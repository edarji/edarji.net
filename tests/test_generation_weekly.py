import copy
import csv
from datetime import date, timedelta
from decimal import Decimal
import html
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'pipeline'))
import fetch_generation_weekly as W
from fetch_official import parse_generation

STAMP = '2026-12-06T15:00:00+00:00'


def csv_month(period='2026-10', extra_hour_day=None, liquidation='Original (L0)'):
    year, month = map(int, period.split('-'))
    rows = [['Estadistica de Energia Generada (MWh)'], ['Sistema Electrico Nacional'],
            [f'Dias de Operacion del Mes de: {W.MONTH_NAMES[month - 1]} {year}'],
            ['Proceso de Liquidacion: ' + liquidation],
            ['Archivo creado el 14/nov/2026 05:00:01 hrs.'],
            ['Sistema', ' Dia', ' Hora', *W.TECHNOLOGIES]]
    for d in W.month_days(period):
        for hour in range(1, 26 if d.day == extra_hour_day else 25):
            rows.append(['SEN', d.strftime('%d/%m/%Y'), str(hour), '1', *(['0'] * 10)])
    return encode(rows)


def encode(rows):
    buffer = io.StringIO()
    csv.writer(buffer).writerows(rows)
    return buffer.getvalue().encode()


def archive(*reports):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as output:
        for i, raw in enumerate(reports):
            output.writestr(f'report-{i}.csv', raw)
    return buffer.getvalue()


def source_page(latest='2026-10-17'):
    inputs = {'__VIEWSTATE': 'public-test-state'}
    for control in ['FechaConsulta', 'FechaInicial', 'FechaFinal']:
        inputs['ctl00_ContentPlaceHolder1_' + control + '_AD'] = '[[2016,4,30],[2026,10,17],[2026,10,17]]'
        inputs['ctl00$ContentPlaceHolder1$' + control] = latest
        inputs['ctl00$ContentPlaceHolder1$' + control + '$dateInput'] = 'octubre de 2026'
    return ''.join(f'<input name="{html.escape(k)}" value="{html.escape(v)}" type="hidden">'
                   for k, v in inputs.items()).encode()


def cache_for_days(values):
    months = {}
    for day, mwh, records in values:
        entry = months.setdefault(day[:7], {'period': day[:7], 'liquidation': 'Original (L0)',
            'fetched_at': STAMP, 'published_label': 'fixture', 'days': []})
        entry['days'].append({'date': day, 'mwh': str(mwh), 'records': records})
    return {'schema_version': 1, 'system': 'SEN', 'unit': 'MWh',
            'liquidation_policy': W.POLICY, 'months': months}


def week_days(year, week, values, extra_day=None):
    start = date.fromisocalendar(year, week, 1)
    return [((start + timedelta(days=i)).isoformat(), value, 25 if i == extra_day else 24)
            for i, value in enumerate(values)]


class GenerationWeeklyTests(unittest.TestCase):
    def test_legacy_monthly_parser_preserves_real_october_2021_hour_25(self):
        fixture = Path(__file__).parent/'fixtures/generation/2021-10-L0.csv'
        raw = fixture.read_text()
        result = parse_generation(raw)
        self.assertEqual(result['period'], '2021-10')
        self.assertEqual(result['rows'], 745)
        self.assertEqual(sum(Decimal(str(item['value'])) for item in result['items']), Decimal('27626322.4019'))
        rows = list(csv.reader(io.StringIO(raw)))
        at = next(i for i, row in enumerate(rows) if row and row[0].strip() == 'Sistema')
        missing = copy.deepcopy(rows)
        missing.pop(at + 1)
        with self.assertRaisesRegex(ValueError, 'incompleto'):
            parse_generation(encode(missing).decode())
        duplicate = rows + [rows[-1]]
        with self.assertRaisesRegex(ValueError, 'duplicada'):
            parse_generation(encode(duplicate).decode())

    def test_hour_25_and_zero_technologies_are_real_energy(self):
        month = W.parse_month(csv_month('2021-10', extra_hour_day=31), '2021-10', STAMP)
        self.assertEqual(month['row_count'], 745)
        self.assertEqual(month['days'][-1], {'date': '2021-10-31', 'mwh': '25', 'records': 25})
        days = {d['date']: d for d in month['days']}
        week = W.week_value(days, 2021, 43, date(2026, 12, 6))
        self.assertEqual(week['value'], Decimal('0.169'))
        self.assertEqual(week['hours_observed'], 169)
        self.assertEqual(week['days_observed'], 7)

    def test_wrong_month_or_liquidation_cannot_silently_replace_requested_data(self):
        with self.assertRaisesRegex(ValueError, 'solicitado'):
            W.parse_month(csv_month('2026-10'), '2025-10', STAMP)
        with self.assertRaisesRegex(ValueError, 'no solicitado'):
            W.parse_archive(archive(csv_month('2026-10')), ['2025-10'], STAMP)
        l0 = csv_month('2025-10')
        l1 = csv_month('2025-10', liquidation='Re-Liquidacion Inicial (L1)')
        result = W.parse_archive(archive(l0, l1), ['2025-10'], STAMP)
        self.assertEqual(list(result), ['2025-10'])
        self.assertEqual(result['2025-10']['liquidation'], 'Original (L0)')
        with self.assertRaisesRegex(ValueError, 'sin todos'):
            W.parse_archive(archive(l1), ['2025-10'], STAMP)
        with self.assertRaisesRegex(ValueError, 'Más de una'):
            W.parse_archive(archive(l0, l0), ['2025-10'], STAMP)

    def test_incomplete_duplicate_wrong_system_and_invalid_cells_are_rejected(self):
        rows = list(csv.reader(io.StringIO(csv_month().decode())))
        for operation in ['missing', 'duplicate', 'system', 'blank', 'nan', 'negative', 'units']:
            with self.subTest(operation=operation):
                broken = copy.deepcopy(rows)
                if operation == 'missing': broken.pop()
                elif operation == 'duplicate': broken.append(broken[-1])
                elif operation == 'system': broken[-1][0] = 'SIN'
                elif operation == 'units': broken[0][0] = 'Energia (MW)'
                else: broken[-1][3] = {'blank': '', 'nan': 'NaN', 'negative': '-1'}[operation]
                with self.assertRaises(ValueError):
                    W.parse_month(encode(broken), '2026-10', STAMP)

    def test_telerik_fields_use_the_two_actual_date_serializations(self):
        fields = W.download_form(source_page(), '2021-01', '2021-12')
        self.assertEqual(fields['ctl00$ContentPlaceHolder1$FechaInicial'], '2021-01-01')
        self.assertEqual(fields['ctl00$ContentPlaceHolder1$FechaFinal'], '2021-12-01')
        prefix = 'ctl00_ContentPlaceHolder1_FechaFinal'
        state = json.loads(fields[prefix + '_dateInput_ClientState'])
        self.assertEqual(state['valueAsString'], '2021-12-01-00-00-00')
        self.assertEqual(state['minDateStr'], '2016-04-30-00-00-00')
        picker = json.loads(fields[prefix + '_ClientState'])
        self.assertEqual(picker['minDateStr'], '4/30/2016 0:0:0')
        self.assertEqual(json.loads(fields[prefix + '_AD'])[2], [2021, 12, 1])

    def test_iso_week_one_reads_previous_december(self):
        values = week_days(2026, 1, [1000] * 7)
        data = W.build_dataset(cache_for_days(values), date(2026, 12, 6), 2021, STAMP)
        first = data['weeks'][0]
        self.assertEqual((first['start_date'], first['end_date']), ('2025-12-29', '2026-01-04'))
        self.assertEqual(first['current_gwh'], 7)
        self.assertEqual(first['current_status'], 'complete')

    def test_band_uses_weekly_totals_excludes_current_and_requires_two_years(self):
        values = week_days(2024, 1, [1000, 9000, 1000, 1000, 1000, 1000, 1000])
        values += week_days(2025, 1, [9000, 1000, 1000, 1000, 1000, 1000, 2000])
        values += week_days(2026, 1, [999999] * 7)
        data = W.build_dataset(cache_for_days(values), date(2026, 12, 6), 2021, STAMP)
        first = data['weeks'][0]
        self.assertEqual(first['historical_min_gwh'], 15)
        self.assertEqual(first['historical_max_gwh'], 16)
        self.assertEqual(first['historical_years'], [2024, 2025])
        one_year = W.build_dataset(cache_for_days(values[7:]), date(2026, 12, 6), 2021, STAMP)['weeks'][0]
        self.assertEqual(one_year['historical_years'], [2025])
        self.assertIsNone(one_year['historical_min_gwh'])
        self.assertIsNone(one_year['historical_max_gwh'])

    def test_partial_week_and_week_53_are_not_filled_or_relabelled(self):
        values = week_days(2026, 44, [1000] * 6)
        data = W.build_dataset(cache_for_days(values), date(2026, 12, 6), 2021, STAMP)
        partial = data['weeks'][43]
        self.assertEqual(partial['current_status'], 'partial')
        self.assertIsNone(partial['current_gwh'])
        self.assertEqual(partial['partial_gwh'], 6)
        self.assertEqual((partial['days_observed'], partial['hours_observed']), (6, 144))
        self.assertIsNone(partial['hours_expected'])
        last = data['weeks'][-1]
        self.assertEqual(last['week'], 53)
        self.assertEqual(last['end_date'], '2027-01-03')
        self.assertEqual(last['historical_years'], [])
        self.assertIsNone(last['historical_min_gwh'])

    def test_refresh_with_cache_only_requests_latest_month(self):
        cache = {'months': {p: {} for p in W.month_range('2021-01', '2026-10')}}
        raw = archive(csv_month())
        with tempfile.TemporaryDirectory() as directory, patch.object(W, 'fetch', return_value=raw) as fetcher:
            result = W.refresh(cache, source_page(), 2021, date(2026, 12, 6), STAMP, Path(directory))
        fetcher.assert_called_once()
        form = fetcher.call_args.args[1]
        self.assertEqual(form['ctl00$ContentPlaceHolder1$FechaInicial'], '2026-10-01')
        self.assertEqual(form['ctl00$ContentPlaceHolder1$FechaFinal'], '2026-10-01')
        self.assertEqual(result['months']['2026-10']['row_count'], 744)

    def test_source_failure_preserves_values_and_successful_timestamps(self):
        old = W.build_dataset(cache_for_days(week_days(2026, 1, [1000] * 7)), date(2026, 12, 6), 2021, STAMP)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            output = root/'weekly.json'
            output.write_text(json.dumps(old))
            args = ['--cache', str(root/'cache.json'), '--output', str(output),
                    '--source-dir', str(root/'source'), '--as-of', '2026-12-06']
            with patch.object(W, 'fetch', side_effect=RuntimeError('fixture source down')):
                self.assertEqual(W.main(args), 1)
            saved = json.loads(output.read_text())
            self.assertEqual(saved['status'], 'stale')
            for field in ['weeks', 'history', 'source', 'fetched_at', 'generated_at']:
                self.assertEqual(saved[field], old[field])
            self.assertEqual(saved['error'], 'fixture source down')
            self.assertNotEqual(saved['last_attempt_at'], old['last_attempt_at'])
            self.assertFalse((root/'cache.json').exists())

    def test_failure_without_prior_data_stays_unavailable(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            args = ['--cache', str(root/'cache.json'), '--output', str(root/'weekly.json'),
                    '--source-dir', str(root/'source'), '--as-of', '2026-12-06']
            with patch.object(W, 'fetch', side_effect=RuntimeError('fixture source down')):
                self.assertEqual(W.main(args), 1)
            result = json.loads((root/'weekly.json').read_text())
            self.assertEqual(result['status'], 'unavailable')
            self.assertIsNone(result['fetched_at'])
            self.assertTrue(all(w['current_gwh'] is None for w in result['weeks']))


if __name__ == '__main__':
    unittest.main()
