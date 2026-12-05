// Actual mapa.js data rules, loaded without DOM, network or browser dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const { voltageLevels, matchesVoltage, voltageLabel, validate } = require('../mem-monitor/mapa.js');

const node = (id, fields) => ({ id, name: id, system: 'SIN', state_code: '19',
  municipality: 'MONTERREY', state: 'NUEVO LEON', pml: [-25.5, ...Array(23).fill(120)], ...fields });
const compound = (id, raw, levels) => node(id, { voltage: null, voltage_raw: raw, voltage_levels: levels });
const geo = { features: Array.from({ length: 32 }, (_, i) => ({
  properties: { code: String(i + 1).padStart(2, '0') }, geometry: { type: 'MultiPolygon' },
})) };
const snapshot = (nodes) => ({ schema_version: 1, market: 'MDA', unit: 'MXN/MWh',
  date: '2026-12-05', fetched_at: '2026-12-05T19:00:00Z', nodes,
  reports: [{ system: 'SIN' }, { system: 'BCA' }, { system: 'BCS' }],
});

test('legacy numeric voltage still filters and displays correctly', () => {
  const a = node('old-400', { voltage: 400 });
  const b = node('old-230', { voltage: 230 });
  assert.deepEqual(voltageLevels(a), [400]);
  assert.equal(matchesVoltage(a, '400'), true);
  assert.equal(matchesVoltage(b, '400'), false);
  assert.equal(matchesVoltage(b, 'all'), true);
  assert.equal(voltageLabel(a), '400');
  assert.doesNotThrow(() => validate(snapshot([a, b]), geo));
});

test('400/230 and 230/400 match 400 kV without choosing a preferred level', () => {
  for (const [raw, levels] of [['400/230', [400, 230]], [' 230 / 400 ', [230, 400]]]) {
    const value = compound('compound', raw, levels);
    assert.equal(matchesVoltage(value, '400'), true);
    assert.equal(voltageLabel(value), raw);
    assert.equal(value.voltage, null);
    assert.doesNotThrow(() => validate(snapshot([value]), geo));
  }
});

test('mixed old/new data includes each matching node once and leaves prices untouched', () => {
  const rows = [node('legacy', { voltage: 400 }),
    node('new-simple', { voltage: 400, voltage_raw: '400', voltage_levels: [400] }),
    compound('new-compound', '230/400', [230, 400]),
    compound('other-compound', '230/115', [230, 115]), node('unknown', { voltage: null })];
  const before = structuredClone(rows);
  assert.deepEqual(rows.filter((n) => matchesVoltage(n, '400')).map((n) => n.id),
    ['legacy', 'new-simple', 'new-compound']);
  assert.equal(rows.filter((n) => matchesVoltage(n, 'all')).length, 5);
  assert.deepEqual(rows, before);
  assert.doesNotThrow(() => validate(snapshot(rows), geo));
});

test('empty/unknown old and new metadata displays a dash and never matches 400 kV', () => {
  for (const fields of [{ voltage: null }, { voltage: null, voltage_raw: '', voltage_levels: [] },
    { voltage: null, voltage_raw: '  ', voltage_levels: [] }]) {
    const value = node('unknown', fields);
    assert.deepEqual(voltageLevels(value), []);
    assert.equal(voltageLabel(value), '—');
    assert.equal(matchesVoltage(value, '400'), false);
    assert.equal(matchesVoltage(value, 'all'), true);
    assert.doesNotThrow(() => validate(snapshot([value]), geo));
  }
});

test('invalid numeric levels or contradictory new metadata is rejected before render', () => {
  const bad = [
    { voltage: '400' }, { voltage: 0 }, { voltage: -400 }, { voltage: NaN }, { voltage: Infinity },
    { voltage: null, voltage_raw: '400/230', voltage_levels: [400, '230'] },
    { voltage: null, voltage_raw: '400/230', voltage_levels: [400, Infinity] },
    { voltage: null, voltage_raw: '400/0', voltage_levels: [400, 0] },
    { voltage: null, voltage_raw: '400/400', voltage_levels: [400, 400] },
    { voltage: 400, voltage_raw: '400/230', voltage_levels: [400, 230] },
    { voltage: null, voltage_raw: '400', voltage_levels: [400] },
    { voltage: 400, voltage_raw: '', voltage_levels: [400] },
    { voltage: null, voltage_raw: 400, voltage_levels: [] },
    { voltage: null, voltage_levels: [] }, { voltage: null, voltage_raw: '' },
  ];
  bad.forEach((fields) => assert.throws(() => validate(snapshot([node('bad', fields)]), geo), /Tensión/));
});
