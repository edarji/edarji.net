/* Generación semanal SEN · contrato 1. Reglas puras, compartidas por la vista y las pruebas. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MEMGeneracionSemanal = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DIA = 86400000;
  class GeneracionInvalida extends Error {}
  const falla = (s) => { throw new GeneracionInvalida(s); };
  const energia = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const anio = (v) => Number.isInteger(v) && v >= 1900 && v < 9999;
  const fecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && Number.isFinite(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
  const sello = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
  const primero = (y) => {
    const cuatro = new Date(Date.UTC(y, 0, 4));
    return cuatro.getTime() - ((cuatro.getUTCDay() + 6) % 7) * DIA;
  };
  const semanasISO = (y) => (primero(y + 1) - primero(y)) / (7 * DIA);
  const fechasSemana = (y, w) => {
    const lunes = primero(y) + (w - 1) * 7 * DIA;
    return { start_date: new Date(lunes).toISOString().slice(0, 10), end_date: new Date(lunes + 6 * DIA).toISOString().slice(0, 10) };
  };

  function leer(data) {
    if (!data || data.schema_version !== 1 || data.metric !== 'generation' || data.unit !== 'GWh'
      || data.system !== 'SEN' || data.calendar !== 'ISO-8601' || !anio(data.current_year)) falla('esquema, unidad o calendario inesperado');
    if (!['official', 'stale', 'unavailable'].includes(data.status) || !sello(data.generated_at)) falla('estado o fecha de generación inválidos');
    if (data.fetched_at !== null && !sello(data.fetched_at)) falla('fecha de descarga inválida');
    if (data.status !== 'unavailable' && data.fetched_at === null) falla('serie disponible sin fecha de descarga');
    const s = data.source;
    if (!s || typeof s.name !== 'string' || !s.name.trim() || typeof s.liquidation_policy !== 'string' || !s.liquidation_policy.trim()) falla('procedencia incompleta');
    let url;
    try { url = new URL(s.url); } catch (_) { falla('URL de fuente inválida'); }
    if (url.protocol !== 'https:' || !/(^|\.)cenace\.gob\.mx$/.test(url.hostname)) falla('fuente de generación inesperada');
    for (const campo of ['last_observed_date', 'last_complete_date']) if (s[campo] !== null && !fecha(s[campo])) falla(`corte inválido: ${campo}`);
    if (s.last_complete_date !== null && (s.last_observed_date === null || s.last_complete_date > s.last_observed_date)) falla('corte completo posterior a la fuente');
    const h = data.history;
    if (!h || !anio(h.from_year) || !anio(h.to_year) || h.from_year > h.to_year || h.to_year >= data.current_year
      || h.min_years !== 2 || !Array.isArray(h.available_years)) falla('ventana histórica inválida');
    const disponibles = new Set(h.available_years);
    if (disponibles.size !== h.available_years.length || h.available_years.some((y) => !anio(y) || y < h.from_year || y > h.to_year)) falla('años históricos incompatibles');
    const cantidad = semanasISO(data.current_year);
    if (!Array.isArray(data.weeks) || data.weeks.length > cantidad) falla('semanas inválidas');
    const porSemana = new Map();
    for (const r of data.weeks) {
      if (!r || !Number.isInteger(r.week) || r.week < 1 || r.week > cantidad || porSemana.has(r.week)) falla('semana repetida o fuera del año ISO');
      const limites = fechasSemana(data.current_year, r.week);
      if (r.start_date !== limites.start_date || r.end_date !== limites.end_date) falla(`fechas incompatibles con S${r.week}`);
      if (!['complete', 'partial', 'missing'].includes(r.current_status)
        || (r.hours_expected !== null && (!Number.isInteger(r.hours_expected) || r.hours_expected <= 0))
        || !Number.isInteger(r.hours_observed) || r.hours_observed < 0
        || (r.hours_expected !== null && r.hours_observed > r.hours_expected)) falla(`cobertura inválida en S${r.week}`);
      if (!Number.isInteger(r.days_observed) || r.days_observed < 0 || r.days_observed > 7) falla(`días inválidos en S${r.week}`);
      if (r.current_status === 'complete') {
        if (!energia(r.current_gwh) || r.hours_expected === null || r.hours_observed !== r.hours_expected || r.days_observed !== 7
          || (r.partial_gwh !== undefined && r.partial_gwh !== null)) falla(`semana completa incompatible: S${r.week}`);
      } else {
        if (r.current_gwh !== null) falla(`una semana incompleta no puede entrar en la línea: S${r.week}`);
        if (r.current_status === 'partial') {
          if (r.hours_observed === 0 || r.days_observed === 0 || r.hours_observed === r.hours_expected
            || (r.partial_gwh !== undefined && r.partial_gwh !== null && !energia(r.partial_gwh))) falla(`parcial inválida en S${r.week}`);
        } else if (r.hours_observed !== 0 || r.days_observed !== 0
          || (r.partial_gwh !== undefined && r.partial_gwh !== null)) falla(`faltante inválido en S${r.week}`);
      }
      if (!Array.isArray(r.historical_years) || new Set(r.historical_years).size !== r.historical_years.length
        || r.historical_years.some((y) => !disponibles.has(y) || r.week > semanasISO(y))) falla(`años de banda inválidos en S${r.week}`);
      if (r.historical_years.length >= h.min_years) {
        if (!energia(r.historical_min_gwh) || !energia(r.historical_max_gwh) || r.historical_min_gwh > r.historical_max_gwh) falla(`banda inválida en S${r.week}`);
      } else if (r.historical_min_gwh !== null || r.historical_max_gwh !== null) falla(`banda sin dos años en S${r.week}`);
      porSemana.set(r.week, { ...r, historical_years: [...r.historical_years].sort((a, b) => a - b) });
    }
    // Completar únicamente el calendario: las semanas no publicadas conservan null, nunca 0.
    const weeks = Array.from({ length: cantidad }, (_, i) => porSemana.get(i + 1) || {
      week: i + 1, ...fechasSemana(data.current_year, i + 1), current_status: 'missing', current_gwh: null,
      partial_gwh: null, hours_observed: 0, hours_expected: null, days_observed: 0,
      historical_min_gwh: null, historical_max_gwh: null, historical_years: [],
    });
    const completas = weeks.filter((r) => r.current_status === 'complete');
    const ultima = completas.length ? completas[completas.length - 1] : null;
    if (s.last_complete_date !== (ultima ? ultima.end_date : null)) falla('última semana completa no coincide con el corte declarado');
    if (data.status === 'unavailable' && weeks.some((r) => r.current_status !== 'missing' || r.historical_years.length)) falla('estado no disponible con observaciones');
    return { ...data, history: { ...h, available_years: [...h.available_years].sort((a, b) => a - b) }, weeks };
  }

  /** Segmentos contiguos: no unir una línea o área a través de null ni de una semana ausente. */
  function segmentos(rows, campos) {
    const salida = []; let tramo = [];
    for (const r of rows) {
      const valido = campos.every((c) => energia(r[c]));
      if (!valido || (tramo.length && r.week !== tramo[tramo.length - 1].week + 1)) {
        if (tramo.length) salida.push(tramo);
        tramo = [];
      }
      if (valido) tramo.push(r);
    }
    if (tramo.length) salida.push(tramo);
    return salida;
  }

  function dominio(rows) {
    const valores = rows.flatMap((r) => [r.current_gwh, r.historical_min_gwh, r.historical_max_gwh]).filter(energia);
    if (!valores.length) return null;
    let lo = Math.min(...valores), hi = Math.max(...valores);
    const margen = Math.max((hi - lo) * 0.08, hi * 0.01, 1);
    lo = Math.max(0, lo - margen); hi += margen;
    const bruto = (hi - lo) / 4, potencia = 10 ** Math.floor(Math.log10(bruto));
    const paso = [1, 2, 2.5, 5, 10].map((v) => v * potencia).find((v) => v >= bruto);
    lo = Math.floor(lo / paso) * paso; hi = Math.ceil(hi / paso) * paso;
    return { lo, hi, paso };
  }
  function aniosTexto(years) {
    if (!years.length) return 'sin años disponibles';
    if (years.length > 1 && years.every((y, i) => !i || y === years[i - 1] + 1)) return `${years[0]}–${years[years.length - 1]}`;
    return years.join(', ');
  }

  /** Mismo SVG en la página y en la revisión estática; sólo recibe el contrato validado por leer(). */
  function svg(data, ancho = 960, semanaSeleccionada = null) {
    const escala = dominio(data.weeks);
    if (!escala) return '';
    const w = Math.max(240, Math.round(ancho) || 960), h = w < 560 ? 250 : 310;
    const m = { l: 54, r: 14, t: 28, b: 48 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    const x = (semana) => m.l + (semana - 1) * pw / (data.weeks.length - 1);
    const y = (gwh) => m.t + (escala.hi - gwh) * ph / (escala.hi - escala.lo);
    const p = (n) => Number(n.toFixed(2));
    const coord = (r, campo) => `${p(x(r.week))},${p(y(r[campo]))}`;
    const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const numero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
    const eje = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
    const historial = data.history.available_years.length ? `Histórico ${aniosTexto(data.history.available_years)}; banda mínimo–máximo sólo con dos o más años por semana.` : 'Sin banda histórica disponible.';
    const corte = data.source.last_complete_date ? `Línea hasta la semana que termina el ${data.source.last_complete_date}.` : 'Sin semanas completas del año actual.';
    const partes = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="g-svg-titulo g-svg-desc">`,
      `<title id="g-svg-titulo">Generación semanal SEN · ${data.current_year} · GWh</title>`,
      `<desc id="g-svg-desc">Semanas ISO de lunes a domingo. ${escape(historial)} ${escape(corte)} Las líneas y la banda se interrumpen cuando falta una semana completa. Los valores exactos están en la tabla.</desc>`,
      `<rect width="${w}" height="${h}" fill="#0b0b0c"/>`,
      '<g fill="#a1a1a6" font-family="IBM Plex Mono,monospace" font-size="11">',
      `<text x="${m.l}" y="16">GWh</text>`,
    ];
    for (let valor = escala.lo; valor <= escala.hi + escala.paso / 2; valor += escala.paso) {
      const cy = p(y(valor));
      partes.push(`<line x1="${m.l}" x2="${w - m.r}" y1="${cy}" y2="${cy}" stroke="#2c2c2e" stroke-width="1"/>`,
        `<text x="${m.l - 8}" y="${cy + 4}" text-anchor="end">${eje.format(valor)}</text>`);
    }
    const saltos = w < 560 ? [1, 10, 20, 30, 40] : [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
    saltos.push(data.weeks.length);
    for (const semana of saltos) partes.push(`<text x="${p(x(semana))}" y="${h - 28}" text-anchor="middle">${semana}</text>`);
    partes.push(`<text x="${w - m.r}" y="${h - 9}" text-anchor="end">Semana ISO</text>`, '</g>');
    for (const tramo of segmentos(data.weeks, ['historical_min_gwh', 'historical_max_gwh'])) {
      if (tramo.length === 1) {
        const r = tramo[0], cx = p(x(r.week));
        partes.push(`<line class="gen-band gen-band-single" data-week="${r.week}" x1="${cx}" x2="${cx}" y1="${p(y(r.historical_min_gwh))}" y2="${p(y(r.historical_max_gwh))}" stroke="#596575" stroke-width="5" stroke-linecap="round"/>`);
      } else {
        const superior = tramo.map((r) => coord(r, 'historical_max_gwh')).join(' ');
        const inferior = [...tramo].reverse().map((r) => coord(r, 'historical_min_gwh')).join(' ');
        partes.push(`<polygon class="gen-band" data-weeks="${tramo.map((r) => r.week).join(',')}" points="${superior} ${inferior}" fill="#2a3340" stroke="#596575" stroke-width="1" stroke-linejoin="round"/>`);
      }
    }
    for (const tramo of segmentos(data.weeks, ['current_gwh'])) {
      if (tramo.length > 1) partes.push(`<polyline class="gen-line" data-weeks="${tramo.map((r) => r.week).join(',')}" points="${tramo.map((r) => coord(r, 'current_gwh')).join(' ')}" fill="none" stroke="#64d2ff" stroke-width="${w < 560 ? 2 : 2.5}" stroke-linejoin="round" stroke-linecap="round"/>`);
      for (const r of tramo) partes.push(`<circle class="gen-point" data-week="${r.week}" cx="${p(x(r.week))}" cy="${p(y(r.current_gwh))}" r="${w < 560 ? 1.8 : 2.5}" fill="#64d2ff"/>`);
    }
    const seleccionada = data.weeks.find((r) => r.week === semanaSeleccionada);
    if (seleccionada) {
      const cx = p(x(seleccionada.week));
      partes.push(`<line class="gen-selected-line" data-week="${seleccionada.week}" x1="${cx}" x2="${cx}" y1="${m.t}" y2="${m.t + ph}" stroke="#e6c577" stroke-width="1.5" stroke-dasharray="4 4"/>`);
      // Una selección sin total completo sólo marca la semana, nunca inventa un punto.
      if (energia(seleccionada.current_gwh)) partes.push(`<circle class="gen-selected-point" data-week="${seleccionada.week}" cx="${cx}" cy="${p(y(seleccionada.current_gwh))}" r="5" fill="#0b0b0c" stroke="#e6c577" stroke-width="2"/>`);
    }
    const pasoSemana = pw / (data.weeks.length - 1);
    for (const r of data.weeks) {
      const actual = r.current_status === 'complete' ? `${numero.format(r.current_gwh)} GWh` : r.current_status === 'partial' ? 'semana parcial, fuera de la línea' : 'sin dato completo';
      const rango = r.historical_years.length >= 2 ? `${numero.format(r.historical_min_gwh)}–${numero.format(r.historical_max_gwh)} GWh, ${r.historical_years.length} años` : `sin banda, ${r.historical_years.length} años`;
      const izq = Math.max(m.l, x(r.week) - pasoSemana / 2), der = Math.min(w - m.r, x(r.week) + pasoSemana / 2);
      partes.push(`<rect class="gen-hit" data-week="${r.week}" x="${p(izq)}" y="${m.t}" width="${p(der - izq)}" height="${ph}" fill="transparent"><title>${escape(`S${r.week} · ${data.current_year}: ${actual} · Histórico: ${rango}`)}</title></rect>`);
    }
    partes.push('</svg>');
    return partes.join('\n');
  }
  return { GeneracionInvalida, leer, semanasISO, fechasSemana, segmentos, dominio, aniosTexto, svg };
});
