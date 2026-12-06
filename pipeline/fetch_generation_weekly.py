"""Weekly SEN generation from CENACE hourly MWh, consistently Original (L0).

The public download is monthly; it is not a monthly-resolution series. Cache
validated daily sums so ordinary refreshes only fetch missing months and the
latest published month. Never substitute demand, forecasts or a later liquidation.
"""
import argparse
import calendar
import csv
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import sys
import zipfile

from fetch_official import ROOT, ZONE, GEN_URL, Page, fetch, atomic_json

MONTH_NAMES = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
               'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre')
TECHNOLOGIES = ('Eolica', 'Fotovoltaica', 'Biomasa', 'Carboelectrica', 'Ciclo Combinado',
                'Combustion Interna', 'Geotermoelectrica', 'Hidroelectrica',
                'Nucleoelectrica', 'Termica Convencional', 'Turbo Gas')
POLICY = 'L0_only'


def decimal_mwh(value):
    try:
        result = Decimal(value)
    except (InvalidOperation, TypeError, ValueError) as error:
        raise ValueError('MWh vacío o no numérico') from error
    if not result.is_finite() or result < 0:
        raise ValueError('MWh no finito o negativo')
    return result


def month_days(period):
    if not re.fullmatch(r'\d{4}-\d{2}', period):
        raise ValueError('Periodo mensual inválido')
    year, month = map(int, period.split('-'))
    return [date(year, month, d) for d in range(1, calendar.monthrange(year, month)[1] + 1)]


def month_range(first, last):
    current = month_days(first)[0]
    end = month_days(last)[0]
    result = []
    while current <= end:
        result.append(current.strftime('%Y-%m'))
        current = date(current.year + (current.month == 12), current.month % 12 + 1, 1)
    return result


def csv_header(raw):
    rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
    at = next((i for i, row in enumerate(rows) if row and row[0].strip() == 'Sistema'), None)
    if at is None:
        raise ValueError('CSV de generación sin encabezado')
    preamble = '\n'.join(' '.join(r).strip() for r in rows[:at])
    if '(MWh)' not in preamble or 'Sistema Electrico Nacional' not in preamble:
        raise ValueError('Unidad o cobertura de generación incompatible')
    liquidation = re.search(r'Proceso de Liquidacion:\s*([^\n]+)', preamble)
    period = re.search(r'Mes de:\s*([a-z]+)\s+(\d{4})', preamble)
    published = re.search(r'creado el ([^\n]+? hrs\.)', preamble)
    if not liquidation or not period or period[1] not in MONTH_NAMES or not published:
        raise ValueError('Procedencia mensual incompleta')
    declared = f'{int(period[2]):04}-{MONTH_NAMES.index(period[1]) + 1:02}'
    return rows, at, liquidation[1].strip(), declared, published[1]


def parse_month(raw, requested_period, fetched_at, source_file=''):
    rows, at, liquidation, declared, published = csv_header(raw)
    if declared != requested_period:
        raise ValueError(f'Periodo solicitado {requested_period}; CENACE devolvió {declared}')
    if liquidation != 'Original (L0)':
        raise ValueError('Se requiere liquidación Original (L0)')
    headers = [c.strip() for c in rows[at]]
    if headers[:3] != ['Sistema', 'Dia', 'Hora'] or tuple(headers[3:]) != TECHNOLOGIES:
        raise ValueError('Columnas o tecnologías de generación incompatibles')
    days = {d: {} for d in month_days(requested_period)}
    for row in rows[at + 1:]:
        if not row or not any(c.strip() for c in row):
            continue
        if len(row) != len(headers) or row[0] != 'SEN':
            raise ValueError('Fila de generación incompatible: se espera SEN agregado')
        day = datetime.strptime(row[1], '%d/%m/%Y').date()
        hour = int(row[2])
        if day not in days or not 1 <= hour <= 25:
            raise ValueError('Día u hora fuera del periodo solicitado')
        if hour in days[day]:
            raise ValueError(f'Registro horario duplicado: {day} H{hour}')
        days[day][hour] = sum((decimal_mwh(cell) for cell in row[3:]), Decimal(0))
    result = []
    for day, hours in days.items():
        # SEN has 1–24 and, on some dates, an additional official H25. These
        # are report records, not timestamps converted using one time zone.
        if not set(range(1, 25)).issubset(hours):
            raise ValueError(f'Día incompleto en reporte mensual: {day}')
        result.append({'date': day.isoformat(), 'mwh': str(sum(hours.values(), Decimal(0))),
                       'records': len(hours)})
    return {'period': requested_period, 'liquidation': liquidation, 'published_label': published,
            'fetched_at': fetched_at, 'source_file': source_file, 'sha256': sha256(raw).hexdigest(),
            'row_count': sum(d['records'] for d in result), 'days': result}


def parse_archive(raw, requested_periods, fetched_at):
    result = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        if sum(item.file_size for item in archive.infolist()) > 100_000_000:
            raise ValueError('Archivo de generación excesivamente grande')
        for name in archive.namelist():
            if not name.lower().endswith('.csv'):
                continue
            content = archive.read(name)
            _, _, liquidation, declared, _ = csv_header(content)
            if liquidation != 'Original (L0)':
                continue
            if declared not in requested_periods:
                raise ValueError(f'Periodo no solicitado en ZIP: {declared}')
            if declared in result:
                raise ValueError(f'Más de una publicación L0 para {declared}')
            result[declared] = parse_month(content, declared, fetched_at, name)
    if set(result) != set(requested_periods):
        raise ValueError('ZIP sin todos los meses L0 solicitados')
    return result


def download_form(html, first, last):
    page = Page(); page.feed(html.decode('utf-8-sig'))
    fields = dict(page.fields)
    for control, period in [('FechaConsulta', first), ('FechaInicial', first), ('FechaFinal', last)]:
        year, month = map(int, period.split('-'))
        selected = [year, month, 1]
        prefix = 'ctl00_ContentPlaceHolder1_' + control
        name = 'ctl00$ContentPlaceHolder1$' + control
        lo, hi = json.loads(fields[prefix + '_AD'])[:2]
        # The two Telerik controls serialize min/max dates differently.
        hidden = lambda d: f'{d[0]:04}-{d[1]:02}-{d[2]:02}-00-00-00'
        picker = lambda d: f'{d[1]}/{d[2]}/{d[0]:04} 0:0:0'
        visible = f'{MONTH_NAMES[month - 1]} de {year}'
        fields[prefix + '_AD'] = json.dumps([lo, hi, selected], separators=(',', ':'))
        fields[name] = f'{year:04}-{month:02}-01'
        fields[name + '$dateInput'] = visible
        fields[prefix + '_dateInput_ClientState'] = json.dumps({
            'enabled': True, 'emptyMessage': '', 'validationText': hidden(selected),
            'valueAsString': hidden(selected), 'minDateStr': hidden(lo), 'maxDateStr': hidden(hi),
            'lastSetTextBoxValue': visible}, separators=(',', ':'))
        fields[prefix + '_ClientState'] = json.dumps({
            'minDateStr': picker(lo), 'maxDateStr': picker(hi)}, separators=(',', ':'))
    fields.update({'__EVENTTARGET': '', '__EVENTARGUMENT': '',
                   'ctl00$ContentPlaceHolder1$DescargarReportes': 'Descargar en archivo .zip'})
    return fields


def read_cache(path):
    if not path.exists():
        return {'schema_version': 1, 'system': 'SEN', 'unit': 'MWh',
                'liquidation_policy': POLICY, 'months': {}}
    cache = json.loads(path.read_text())
    if (cache.get('schema_version'), cache.get('system'), cache.get('unit'),
            cache.get('liquidation_policy')) != (1, 'SEN', 'MWh', POLICY):
        raise ValueError('Caché semanal incompatible')
    for period, entry in cache['months'].items():
        if entry['period'] != period or entry['liquidation'] != 'Original (L0)':
            raise ValueError('Mes de caché incompatible')
        if [d['date'] for d in entry['days']] != [d.isoformat() for d in month_days(period)]:
            raise ValueError('Días de caché incompletos o duplicados')
        for day in entry['days']:
            decimal_mwh(day['mwh'])
            if type(day['records']) is not int or day['records'] not in (24, 25):
                raise ValueError('Cobertura diaria de caché inválida')
        if sum(d['records'] for d in entry['days']) != entry['row_count']:
            raise ValueError('Conteo de caché incompatible')
    return cache


def week_value(days, year, week, as_of):
    try:
        start = date.fromisocalendar(year, week, 1)
    except ValueError:
        return None
    dates = [start + timedelta(days=n) for n in range(7)]
    observed = [days[d.isoformat()] for d in dates if d.isoformat() in days]
    records = sum(d['records'] for d in observed)
    total = sum((decimal_mwh(d['mwh']) for d in observed), Decimal(0)) / 1000
    complete = len(observed) == 7 and dates[-1] < as_of
    return {'start_date': start.isoformat(), 'end_date': dates[-1].isoformat(),
            'value': total if complete else None, 'partial': total if observed and not complete else None,
            'status': 'complete' if complete else 'partial' if observed else 'missing',
            'days_observed': len(observed), 'hours_observed': records,
            'hours_expected': records if complete else None}


def build_dataset(cache, as_of, history_start, generated_at):
    current_year = as_of.isocalendar().year
    days = {day['date']: day for entry in cache['months'].values() for day in entry['days']}
    years = list(range(history_start, current_year))
    weeks = []
    contributors = set()
    for week in range(1, date(current_year, 12, 28).isocalendar().week + 1):
        current = week_value(days, current_year, week, as_of)
        prior = [(year, week_value(days, year, week, as_of)) for year in years]
        prior = [(year, value['value']) for year, value in prior if value and value['status'] == 'complete']
        contributors.update(year for year, _ in prior)
        values = [value for _, value in prior]
        weeks.append({'week': week, 'start_date': current['start_date'], 'end_date': current['end_date'],
                      'current_status': current['status'],
                      'current_gwh': float(current['value']) if current['value'] is not None else None,
                      'partial_gwh': float(current['partial']) if current['partial'] is not None else None,
                      'days_observed': current['days_observed'], 'hours_observed': current['hours_observed'],
                      'hours_expected': current['hours_expected'],
                      'historical_min_gwh': float(min(values)) if len(values) >= 2 else None,
                      'historical_max_gwh': float(max(values)) if len(values) >= 2 else None,
                      'historical_years': [year for year, _ in prior]})
    last = max(cache['months'], default=None)
    completed = [w['end_date'] for w in weeks if w['current_status'] == 'complete']
    return {'schema_version': 1, 'metric': 'generation', 'unit': 'GWh', 'system': 'SEN',
            'calendar': 'ISO-8601', 'current_year': current_year, 'status': 'official' if last else 'unavailable',
            'generated_at': generated_at,
            'fetched_at': max((m['fetched_at'] for m in cache['months'].values()), default=None),
            'last_attempt_at': generated_at, 'error': None,
            'source': {'name': 'CENACE · Generación liquidada · SEN', 'url': GEN_URL,
                       'liquidation': 'Original (L0)', 'liquidation_policy': POLICY,
                       'last_observed_date': max(days, default=None),
                       'last_complete_date': max(completed, default=None),
                       'last_published_period': last,
                       'published_label': cache['months'][last]['published_label'] if last else None,
                       'technologies': list(TECHNOLOGIES),
                       'hour_basis': 'CENACE operation-day records 1–24, plus official 25 when present'},
            'history': {'from_year': history_start, 'to_year': current_year - 1,
                        'available_years': sorted(contributors), 'min_years': 2}, 'weeks': weeks}


def refresh(cache, page_raw, history_start, as_of, fetched_at, source_dir):
    page = Page(); page.feed(page_raw.decode('utf-8-sig'))
    latest = page.fields['ctl00$ContentPlaceHolder1$FechaConsulta'][:7]
    month_days(latest)
    if latest > as_of.strftime('%Y-%m'):
        raise ValueError('La fuente anunció un mes futuro')
    first = date.fromisocalendar(history_start, 1, 1).strftime('%Y-%m')
    required = month_range(first, latest)
    wanted = [p for p in required if p not in cache['months'] or p == latest]
    # At most one contiguous request per year of missing months. The committed
    # cache makes normal daily runs a single request for the latest month.
    groups = []
    for period in wanted:
        if groups and groups[-1][-1][:4] == period[:4] and month_range(groups[-1][-1], period)[-2:] == [groups[-1][-1], period]:
            groups[-1].append(period)
        else:
            groups.append([period])
    for periods in groups:
        raw = fetch(GEN_URL, download_form(page_raw, periods[0], periods[-1]))
        months = parse_archive(raw, periods, fetched_at)
        source_dir.mkdir(parents=True, exist_ok=True)
        (source_dir / f'{periods[0]}_{periods[-1]}.zip').write_bytes(raw)
        cache['months'].update(months)
        print(f'Generación L0: {periods[0]} → {periods[-1]} ({len(months)} meses)', flush=True)
    if not required or any(p not in cache['months'] for p in required):
        raise ValueError('Histórico mensual incompleto')
    return cache


def preserve_failure(output, cache, as_of, history_start, stamp, error):
    if output.exists():
        previous = json.loads(output.read_text())
        previous['status'] = 'stale' if previous.get('fetched_at') else 'unavailable'
    else:
        previous = build_dataset(cache, as_of, history_start, stamp)
        previous['status'] = 'stale' if previous['fetched_at'] else 'unavailable'
    previous['last_attempt_at'] = stamp
    previous['error'] = str(error)
    # Preserve data, generated_at and fetched_at of the last valid publication.
    atomic_json(output, previous)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / 'pipeline/generation-cache.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'mem-monitor/data/generacion-semanal.json')
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'pipeline/generation-source')
    parser.add_argument('--as-of', type=date.fromisoformat, default=datetime.now(ZONE).date())
    parser.add_argument('--history-start', type=int)
    args = parser.parse_args(argv)
    history_start = args.history_start or args.as_of.isocalendar().year - 5
    if not 2016 <= history_start < args.as_of.isocalendar().year:
        parser.error('history-start debe ser un año anterior al actual, desde 2016')
    stamp = datetime.now(timezone.utc).isoformat()
    cache = {'schema_version': 1, 'system': 'SEN', 'unit': 'MWh', 'liquidation_policy': POLICY, 'months': {}}
    try:
        cache = read_cache(args.cache)
        page_raw = fetch(GEN_URL)
        cache = refresh(cache, page_raw, history_start, args.as_of, stamp, args.source_dir)
        result = build_dataset(cache, args.as_of, history_start, stamp)
        atomic_json(args.cache, cache)
        atomic_json(args.output, result)
        return 0
    except Exception as error:
        preserve_failure(args.output, cache, args.as_of, history_start, stamp, error)
        print(f'Generación semanal: {error}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
