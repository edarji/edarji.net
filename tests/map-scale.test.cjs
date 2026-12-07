const test = require('node:test');
const assert = require('node:assert/strict');
const { domain24h, color, gradient, zeroPosition, palette } = require('../mem-monitor/mapa-escala.js');

const node = (id, state, values) => ({ id, state_code: state,
  pml: Array.isArray(values) ? values : Array(24).fill(values) });

test('the domain uses hourly state means, not individual node extremes', () => {
  const nodes = [node('a', '01', 0), node('b', '01', 1000), node('c', '02', 100)];
  nodes[1].pml[23] = 2000;
  const before = structuredClone(nodes);
  // State 01: 500 in H1–H23, 1000 in H24. State 02: 100 throughout.
  assert.deepEqual(domain24h(nodes), { min: 0, max: 1000, hasData: true });
  assert.deepEqual(nodes, before);
});

test('the same state price keeps its color across hours with different cross-sectional extremes', () => {
  const steady = node('steady', '01', 100);
  const other = node('variable', '02', [1000, ...Array(23).fill(20)]);
  const daily = domain24h([steady, other]);
  // The fixed 0–1000 domain puts 100 at 10% of the positive palette in every hour.
  for (const price of steady.pml) assert.equal(color(price, daily), 'rgb(237,227,231)');
  assert.deepEqual(daily, { min: 0, max: 1000, hasData: true });
});

test('all 24 hours and only the supplied system/voltage subset determine the domain', () => {
  const ordinary = node('ordinary', '01', 100);
  const selected = node('selected', '02', 200);
  selected.pml[23] = -300;
  assert.deepEqual(domain24h([ordinary, selected]), { min: -300, max: 200, hasData: true });
  assert.deepEqual(domain24h([ordinary]), { min: 0, max: 100, hasData: true });
});

test('unlocated nodes do not distort the state color domain', () => {
  const nodes = [node('located', '01', 100), node('unlocated', null, -100000)];
  assert.deepEqual(domain24h(nodes), { min: 0, max: 100, hasData: true });
  assert.deepEqual(domain24h([nodes[1]]), { min: 0, max: 0, hasData: false });
});

test('negative, zero, positive and missing values remain distinct', () => {
  const daily = domain24h([node('low', '01', -100), node('high', '02', 300)]);
  assert.equal(color(-50, daily), 'rgb(159,195,214)');
  assert.equal(color(0, daily), palette.zero);
  assert.equal(color(150, daily), 'rgb(219,167,166)');
  assert.equal(color(null, daily), palette.missing);
  assert.equal(color(undefined, daily), palette.missing);
  assert.equal(color(NaN, daily), palette.missing);
  assert.equal(color(Infinity, daily), palette.missing);
  assert.equal(zeroPosition(daily), 25);
  assert.equal(gradient(daily), 'linear-gradient(90deg,#4c94b5 0%,#f2f2f7 25.000%,#c45b55 100%)');
});

test('zero is kept in positive-only and negative-only domains', () => {
  const positive = domain24h([node('positive', '01', 400)]);
  const negative = domain24h([node('negative', '01', -50)]);
  assert.deepEqual(positive, { min: 0, max: 400, hasData: true });
  assert.deepEqual(negative, { min: -50, max: 0, hasData: true });
  assert.equal(zeroPosition(positive), 0);
  assert.equal(zeroPosition(negative), 100);
  assert.equal(gradient(positive), 'linear-gradient(90deg,#f2f2f7 0.000%,#c45b55 100%)');
  assert.equal(gradient(negative), 'linear-gradient(90deg,#4c94b5 0%,#f2f2f7 100.000%)');
});

test('a constant zero domain stays valid; an empty domain is not a zero price', () => {
  const zero = domain24h([node('zero', '01', 0)]);
  const empty = domain24h([]);
  assert.deepEqual(zero, { min: 0, max: 0, hasData: true });
  assert.equal(color(0, zero), palette.zero);
  assert.equal(gradient(zero), palette.zero);
  assert.equal(zeroPosition(zero), 50);
  assert.deepEqual(empty, { min: 0, max: 0, hasData: false });
  assert.equal(color(null, empty), palette.missing);
  assert.equal(gradient(empty), palette.missing);
  assert.equal(zeroPosition(empty), null);
});

test('missing hourly values do not become zero observations', () => {
  const absent = node('absent', '01', Array(24).fill(null));
  assert.deepEqual(domain24h([absent]), { min: 0, max: 0, hasData: false });
  const partial = node('partial', '01', [null, -40, ...Array(22).fill(null)]);
  assert.deepEqual(domain24h([absent, partial]), { min: -40, max: 0, hasData: true });
});
