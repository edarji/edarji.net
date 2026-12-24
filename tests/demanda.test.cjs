// Pruebas del lector «demanda v1» con la muestra fija del Issue #18 (CSV 2026-12-05 en datos-demanda@c0878cd).
// No dependen del día de ejecución: `ahora` se pasa siempre explícito.  Ejecutar: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../mem-monitor/demanda.js');

const dir = path.join(__dirname, 'fixtures', 'demanda');
const csv = fs.readFileSync(path.join(dir, '2026-12-05.csv'), 'utf8');
const meta = D.leerMetadata(fs.readFileSync(path.join(dir, 'metadata.json'), 'utf8'));
const filas = D.leerCSV(csv, '2026-12-05');

test('la muestra fija trae 240 filas, 69 demandas, 240 pronósticos y ningún enlace', () => {
  assert.equal(filas.length, 240);
  assert.equal(filas.filter((f) => f.demanda !== null).length, 69);
  assert.equal(filas.filter((f) => f.pronostico !== null).length, 240);
  assert.equal(filas.filter((f) => f.enlace !== null).length, 0);
  assert.equal(meta.dias.at(-1), '2026-12-05');
});

test('A2 · SIN H7: 33,057 MW, pronóstico 33,368 MW, desvío −311 MW y −0.93 %', () => {
  const c = D.cifras(filas, 'SIN', 7);
  assert.equal(c.demanda, 33057);
  assert.equal(c.pronostico, 33368);
  assert.equal(c.desvio.mw, -311);
  assert.equal(c.desvio.pct.toFixed(2), '-0.93');
  assert.equal(D.ultimaHoraValida(filas, 'SIN'), 7);
});

test('A2 · máximo SIN hasta H7: 36,483 MW en H1, cobertura 7/7', () => {
  const c = D.cifras(filas, 'SIN', 7);
  assert.deepEqual(c.maximo, { valor: 36483, hora: 1 });
  assert.deepEqual(c.cobertura, { con_dato: 7, horas: 7 });
});

test('A2/A3 · Peninsular H7 pendiente: pronóstico 1,772 MW, sin demanda ni desvío, consulta 06:10:06 CDMX', () => {
  const c = D.cifras(filas, 'PENINSULAR', 7);
  assert.equal(c.estado, 'pendiente');
  assert.equal(c.demanda, null);
  assert.equal(c.pronostico, 1772);
  assert.deepEqual(c.desvio, { mw: null, pct: null });
  const cdmx = new Intl.DateTimeFormat('es-MX', { timeZone: D.ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(c.consultado));
  assert.equal(cdmx, '06:10:06');
  assert.notEqual(c.consultado, meta.ultima_lectura, 'la consulta global no sustituye el sello propio de la fila');
});

test('Peninsular H6: 1,878 MW y pronóstico 1,831 MW solo al seleccionar H6', () => {
  const c = D.cifras(filas, 'PENINSULAR', 6);
  assert.equal(c.demanda, 1878);
  assert.equal(c.pronostico, 1831);
  assert.equal(D.ultimaHoraValida(filas, 'PENINSULAR'), 6);
});

test('A3 · regiones del SIN en H7: 6 de 7 completas, Peninsular conserva su fila, SIN aparte', () => {
  const r = D.comparacion(filas, 'regiones', 7);
  assert.equal(r.filas.length, 7);
  assert.deepEqual(r.cobertura, { completas: 6, total: 7 });
  assert(r.filas.every((x) => x.hora === 7));
  assert(!r.filas.some((x) => x.gerencia === 'SIN'));
  assert.equal(r.referencia.gerencia, 'SIN');
  const pen = r.filas.find((x) => x.gerencia === 'PENINSULAR');
  assert.equal(pen.estado, 'pendiente');
  assert.equal(pen.pronostico, 1772);
  const s = D.comparacion(filas, 'sistemas', 7);
  assert.deepEqual(s.filas.map((x) => x.gerencia), ['SIN', 'BCA', 'BCS']);
  assert.equal(s.referencia, null);
});

test('A5 · la curva conserva huecos y no prolonga lo observado', () => {
  const t = D.tramos(D.serie(filas, 'SIN'), 'demanda');
  assert.equal(t.length, 1);
  assert.deepEqual(t[0].map((p) => p.hora), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(D.tramos(D.serie(filas, 'SIN'), 'pronostico')[0].length, 24);
  const conHueco = [{ hora: 1, demanda: 5 }, { hora: 2, demanda: null }, { hora: 3, demanda: 7 }];
  assert.deepEqual(D.tramos(conHueco, 'demanda').map((x) => x.length), [1, 1]);
});

test('una celda vacía es null, nunca 0; un 0 con estado ok es inválido', () => {
  const sinDato = csv.replace('2026-12-05,SIN,8,,33796,,,pendiente', '2026-12-05,SIN,8,,,,,pendiente');
  assert.equal(D.cifras(D.leerCSV(sinDato, '2026-12-05'), 'SIN', 8).pronostico, null);
  assert.throws(() => D.leerCSV(csv.replace('SIN,7,33057,', 'SIN,7,0,'), '2026-12-05'), D.DemandaInvalida);
});

test('A6 · CSV inválido: columnas, fecha, estado, duplicados, horas y números', () => {
  const malos = [
    csv.replace('estado_demanda', 'estado'),
    csv.replace('2026-12-05,SIN,7', '2026-12-04,SIN,7'),
    csv.replace('SIN,7,33057,33368,33338,,ok', 'SIN,7,33057,33368,33338,,quizas'),
    csv.replace('2026-12-05,SIN,8,', '2026-12-05,SIN,7,'),
    csv.replace('2026-12-05,SIN,8,', '2026-12-05,SIN,25,'),
    csv.replace('SIN,7,33057', 'SIN,7,abc'),
    csv.replace('SIN,7,33057,33368,33338,,ok', 'SIN,7,,33368,33338,,ok'),
    csv.replace('2026-12-05,SIN,7', '2026-12-05,LUNA,7'),
    '',
  ];
  malos.forEach((texto) => assert.throws(() => D.leerCSV(texto, '2026-12-05'), D.DemandaInvalida));
  assert.throws(() => D.leerCSV(csv, '2026-12-04'), D.DemandaInvalida, 'el día elegido debe coincidir con todas las filas');
  assert.throws(() => D.leerMetadata('{"contrato":"demanda v2","dias":["2026-12-05"],"ultima_lectura":"2026-12-05T13:10:05Z"}'), D.DemandaInvalida);
  assert.throws(() => D.leerMetadata('no es json'), D.DemandaInvalida);
});

test('frescura: 90 min sobre la consulta global y sobre cada fila; otro día = histórico', () => {
  const ahora = Date.parse('2026-12-05T13:50:00Z');
  assert.deepEqual(D.frescura(meta.ultima_lectura, '2026-12-05', ahora), { estado: 'al_dia', minutos: 39 });
  const pen = D.cifras(filas, 'PENINSULAR', 7);
  assert.equal(D.frescura(pen.consultado, '2026-12-05', ahora).estado, 'atrasada', 'fila retrasada aunque la global esté al día');
  assert.equal(D.frescura(meta.ultima_lectura, '2026-12-04', ahora).estado, 'historico');
  assert.equal(D.tramoHora(7), '06:00–07:00');
  assert.equal(D.tramoHora(24), '23:00–24:00');
});

test('niveles de comparación y pertenencia', () => {
  assert.equal(D.nivelDe('BCA'), 'sistemas');
  assert.equal(D.nivelDe('SIN'), 'regiones');
  assert.equal(D.nivelDe('NORTE'), 'regiones');
  assert(D.perteneceA('SIN', 'sistemas') && D.perteneceA('SIN', 'regiones'));
  assert(!D.perteneceA('NORTE', 'sistemas') && !D.perteneceA('BCS', 'regiones'));
});

test('A6/A7 · generación se valida sola y conserva mes, SEN, liquidación y MWh', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'monitor.json'), 'utf8'));
  const g = D.leerGeneracion(data);
  assert.equal(g.system, 'SEN');
  assert.equal(g.unit, 'MWh');
  assert.match(g.period, /^\d{4}-\d{2}$/);
  assert.match(g.liquidation, /L0/);
  const roto = structuredClone(data);
  roto.demand = null; // demanda rota no afecta a la generación
  assert.equal(D.leerGeneracion(roto).items.length, g.items.length);
  const malo = structuredClone(data);
  malo.generation.items[0].value = -1;
  assert.throws(() => D.leerGeneracion(malo), D.DemandaInvalida);
});

test('#32 · H24 «no_acreditada»: se lee como sin demanda y no cuenta en la cobertura', () => {
  const lineas = csv.split('\n');
  const i = lineas.findIndex((l) => l.startsWith('2026-12-05,SIN,24,'));
  const c = lineas[i].split(',');
  c[3] = ''; c[7] = 'no_acreditada';
  lineas[i] = c.join(',');
  const f = D.leerCSV(lineas.join('\n'), '2026-12-05');
  const h24 = D.serie(f, 'SIN').find((x) => x.hora === 24);
  assert.equal(h24.estado, 'no_acreditada');
  assert.equal(h24.demanda, null);
  c[3] = '35000';
  lineas[i] = c.join(',');
  assert.throws(() => D.leerCSV(lineas.join('\n'), '2026-12-05'), /no coinciden/);
});
