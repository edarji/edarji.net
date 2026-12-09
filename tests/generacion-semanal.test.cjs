// Pruebas puras del contrato y la geometría: no abren navegador ni red.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../mem-monitor/generacion-semanal.js');
const real = require('./fixtures/generacion-semanal.json');
const copia = () => structuredClone(real);

test('el snapshot oficial del pipeline cumple el contrato consumido por la página', () => {
  const publicado = require('../mem-monitor/data/generacion-semanal.json');
  const g = G.leer(publicado);
  const completos = g.weeks.filter(r => r.current_status === 'complete');
  const s = G.svg(g);
  assert.equal((s.match(/class="gen-point"/g) || []).length, completos.length);
  assert.equal(g.weeks.length, G.semanasISO(g.current_year));
});
test('semanas ISO: 2026 tiene S53 y S1 cruza diciembre; 2025 tiene 52', () => {
  assert.equal(G.semanasISO(2026), 53);
  assert.equal(G.semanasISO(2025), 52);
  assert.deepEqual(G.fechasSemana(2026, 1), { start_date: '2025-12-29', end_date: '2026-01-04' });
});
test('muestra oficial: totales independientes, corte S43 y parcial fuera de línea', () => {
  const antes = JSON.stringify(real), g = G.leer(real);
  assert.equal(g.weeks.length, 53);
  assert.equal(g.weeks[40].current_gwh, 7260.6327036);
  assert.equal(g.weeks[42].current_gwh, 6765.2985341);
  assert.equal(g.weeks[43].current_gwh, null);
  assert.equal(g.weeks[43].partial_gwh, 5773.3439248);
  assert.equal(g.weeks[43].hours_expected, null);
  assert.equal(g.weeks[0].current_gwh, null, 'un hueco no se convierte en cero');
  assert.deepEqual(G.segmentos(g.weeks, ['current_gwh']).map(t => t.map(r => r.week)), [[41, 42, 43]]);
  assert.equal(g.source.last_complete_date, '2026-10-25');
  assert.equal(JSON.stringify(real), antes, 'el lector no muta la entrada');
});
test('acepta Hora 25 en cobertura completa y cero como dato válido', () => {
  const f = copia();
  Object.assign(f.weeks[0], { current_gwh: 0, hours_observed: 169, hours_expected: 169 });
  const g = G.leer(f);
  assert.equal(g.weeks[40].current_gwh, 0);
  assert.match(G.svg(g), /class="gen-point" data-week="41"/);
  assert.equal(G.dominio(g.weeks).lo, 0);
});
test('rechaza unidades, semanas parciales como completas y cortes falsos', () => {
  for (const cambiar of [
    f => { f.unit = 'MWh'; },
    f => { f.weeks[3].current_gwh = f.weeks[3].partial_gwh; },
    f => { f.weeks[0].hours_expected = null; },
    f => { f.weeks[0].days_observed = 6; },
    f => { f.source.last_complete_date = '2026-11-01'; },
    f => { f.weeks[0].start_date = '2026-10-06'; },
  ]) {
    const f = copia(); cambiar(f);
    assert.throws(() => G.leer(f), G.GeneracionInvalida);
  }
});
test('histórico: excluye año actual, exige dos años y no inventa S53 de 2021–2025', () => {
  const f = copia(); f.history.available_years = [2021, 2022];
  Object.assign(f.weeks[0], { historical_years: [2021, 2022], historical_min_gwh: 5000, historical_max_gwh: 8000 });
  assert.equal(G.leer(f).weeks[40].historical_years.length, 2);
  for (const cambiar of [
    g => { g.history.available_years.push(2026); },
    g => { g.weeks[0].historical_years = [2021]; },
    g => { g.weeks[0].historical_min_gwh = 9000; },
    g => { g.weeks.push({ ...g.weeks[0], week: 53, ...G.fechasSemana(2026, 53) }); },
  ]) {
    const mal = structuredClone(f); cambiar(mal);
    assert.throws(() => G.leer(mal), G.GeneracionInvalida);
  }
});
test('SVG usa tramos lineales, rompe ambos huecos y no extiende la banda a S53', () => {
  // Valores sintéticos exclusivamente para comprobar geometría de banda y huecos.
  const f = copia(); f.history.available_years = [2021, 2022];
  for (const r of f.weeks.slice(0, 3)) Object.assign(r, { historical_years: [2021, 2022], historical_min_gwh: 5000, historical_max_gwh: 8000 });
  let g = G.leer(f), s = G.svg(g, 960);
  assert.match(s, /class="gen-band" data-weeks="41,42,43"/);
  assert.match(s, /class="gen-line" data-weeks="41,42,43"/);
  assert.doesNotMatch(s, /class="gen-point" data-week="44"/);
  Object.assign(f.weeks[1], { current_status: 'missing', current_gwh: null, hours_observed: 0, hours_expected: null, days_observed: 0, historical_years: [], historical_min_gwh: null, historical_max_gwh: null });
  g = G.leer(f); s = G.svg(g, 254);
  assert.deepEqual(G.segmentos(g.weeks, ['current_gwh']).map(t => t.map(r => r.week)), [[41], [43]]);
  assert.equal((s.match(/class="gen-band gen-band-single"/g) || []).length, 2);
  assert.doesNotMatch(s, /polyline|polygon/);
  assert.doesNotMatch(s, /class="gen-band[^"]*" data-week="53"/);
  assert.match(s, /viewBox="0 0 254 250"/);
});
test('la escala ignora energía parcial y mantiene una serie vacía sin gráfica', () => {
  const f = copia(); f.weeks[3].partial_gwh = 1e9;
  const g = G.leer(f);
  assert(G.dominio(g.weeks).hi < 10000);
  const vacio = copia(); vacio.weeks = []; vacio.source.last_complete_date = null;
  const v = G.leer(vacio);
  assert.equal(G.dominio(v.weeks), null);
  assert.equal(G.svg(v), '');
});

test('seleccionar semanas completas, parciales o ausentes no cambia la serie ni inventa puntos', () => {
  const g = G.leer(real), antes = JSON.stringify(g);
  for (const [week, completa] of [[43, true], [44, false], [1, false], [53, false]]) {
    for (const ancho of [960, 254]) {
      const s = G.svg(g, ancho, week);
      assert.match(s, new RegExp(`class="gen-selected-line" data-week="${week}"`));
      assert.equal((s.match(/class="gen-selected-point"/g) || []).length, completa ? 1 : 0);
      assert.equal((s.match(/class="gen-point"/g) || []).length, 3);
      assert.match(s, /class="gen-line" data-weeks="41,42,43"/);
      assert.doesNotMatch(s, /NaN|Infinity/);
    }
  }
  assert.equal(JSON.stringify(g), antes, 'selección y resize no modifican los datos');
  assert.doesNotMatch(G.svg(g, 960, 54), /class="gen-selected-/);
});

test('un cero completo se destaca como dato; un parcial sin total no se dibuja', () => {
  const f = copia();
  f.weeks[0].current_gwh = 0;
  f.weeks[3].partial_gwh = null;
  const g = G.leer(f);
  assert.match(G.svg(g, 960, 41), /class="gen-selected-point" data-week="41"/);
  assert.doesNotMatch(G.svg(g, 960, 44), /class="gen-selected-point"/);
  const sinCompletas = copia();
  sinCompletas.weeks = [sinCompletas.weeks[3]];
  sinCompletas.source.last_complete_date = null;
  assert.equal(G.svg(G.leer(sinCompletas), 960, 44), '', 'sin escala no aparece una curva parcial');
});
