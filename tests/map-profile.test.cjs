// Synthetic nodal series: no network, browser, or published price package required.
const test = require('node:test');
const assert = require('node:assert/strict');
const { nodeProfile, profileGeometry, directoryRows, filterNodes } = require('../mem-monitor/mapa.js');

const makeNode = (id = 'NODE-A', prices = Array.from({ length: 24 }, (_, i) => (i - 1) * 10)) => ({
  id, name: 'Nodo de prueba', municipality: 'Municipio de prueba', state: 'Entidad de prueba',
  state_code: '01', system: 'SIN', voltage: 400, pml: prices,
});
const packet = nodes => ({ date: '2026-12-08', fetched_at: '2026-12-08T13:17:00Z', nodes });
const selection = data => ({ id: 'NODE-A', date: data.date, fetchedAt: data.fetched_at });

test('H1 and H24 show the original nodal values, not the state average or adjacent hour', () => {
  const data = packet([makeNode(), makeNode('NODE-B', Array(24).fill(9000))]);
  const before = structuredClone(data);
  for (const hour of [1, 2, 12, 24]) {
    const view = nodeProfile(data, selection(data), data.nodes, hour);
    assert.equal(view.price, data.nodes[0].pml[hour - 1]);
    assert.equal(view.hours[hour - 1].price, view.price);
    assert.deepEqual(view.hours.map(p => p.hour), Array.from({ length: 24 }, (_, i) => i + 1));
    assert.equal(view.date, data.date);
    assert.equal(view.node.id, 'NODE-A');
  }
  assert.deepEqual(data, before);
});

test('a profile remains on the same node when system, state or search excludes it', () => {
  const data = packet([makeNode(), { ...makeNode('NODE-B'), system: 'BCS', state_code: '03', voltage: 230 }]);
  const chosen = selection(data), before = structuredClone({ data, chosen });
  const matching = [
    directoryRows(filterNodes(data.nodes, 'BCS', 'all'), null, '', 24),
    directoryRows(data.nodes, '03', '', 24),
    directoryRows(data.nodes, null, 'sin coincidencias', 24),
  ];
  for (const rows of matching) {
    const view = nodeProfile(data, chosen, rows, 24);
    assert.equal(view.node.id, 'NODE-A');
    assert.equal(view.outside, true);
    assert.equal(view.hours.length, 24);
    assert.equal(view.price, 220);
  }
  assert.equal(nodeProfile(data, chosen, data.nodes, 24).outside, false);
  assert.deepEqual({ data, chosen }, before);
});

test('pagination and price ordering are independent of the open profile', () => {
  const nodes = Array.from({ length: 85 }, (_, i) => makeNode(`NODE-${i}`, Array(24).fill(i)));
  const data = packet(nodes), rows = directoryRows(nodes, null, 'Nodo', 24);
  const page = 1, visible = rows.slice(page * 40, (page + 1) * 40), target = visible[4];
  const chosen = { ...selection(data), id: target.id };
  const before = structuredClone({ rows, visible, chosen, page });
  assert.equal(nodeProfile(data, chosen, rows, 24).node.id, target.id);
  assert.equal(nodeProfile(data, null, rows, 24), null);
  assert.deepEqual({ rows, visible, chosen, page }, before);
});

test('a newer download replaces values and date, including a correction on the same day', () => {
  const previous = packet([makeNode()]), chosen = selection(previous);
  const correction = { ...previous, fetched_at: '2026-12-08T16:17:00Z', nodes: [makeNode('NODE-A', Array(24).fill(-30))] };
  const corrected = nodeProfile(correction, chosen, correction.nodes, 24);
  assert.equal(corrected.updated, true);
  assert.equal(corrected.price, -30);
  assert.equal(corrected.date, previous.date);
  const tomorrow = { ...correction, date: '2026-12-09', nodes: [makeNode('NODE-A', Array(24).fill(40))] };
  const next = nodeProfile(tomorrow, chosen, tomorrow.nodes, 1);
  assert.equal(next.updated, true);
  assert.equal(next.date, '2026-12-09');
  assert.equal(next.price, 40);
});

test('a removed node exposes no previous curve or price after a new download', () => {
  const previous = packet([makeNode()]);
  const current = { ...previous, date: '2026-12-09', nodes: [makeNode('NODE-B')] };
  const view = nodeProfile(current, selection(previous), current.nodes, 24);
  assert.equal(view.id, 'NODE-A');
  assert.equal(view.node, null);
  assert.equal(view.price, null);
  assert.deepEqual(view.hours, []);
  assert.deepEqual(view.segments, []);
  assert.equal(view.updated, true);
});

test('zero and negative prices are observations; absent values split the curve', () => {
  const prices = [-10, 0, null, NaN, 30, Infinity, ...Array(18).fill(null)];
  const data = packet([makeNode('NODE-A', prices)]);
  const view = nodeProfile(data, selection(data), data.nodes, 2);
  assert.equal(view.price, 0);
  assert.deepEqual(view.segments.map(s => s.map(p => p.hour)), [[1, 2], [5]]);
  assert.equal(view.hours[2].price, null);
  assert.equal(view.hours[3].price, null);
  assert.equal(view.hours[5].price, null);
  assert.equal(view.min, -10);
  assert.equal(view.max, 30);
  const chart = profileGeometry(view, 320);
  assert.equal(chart.paths.length, 2);
  assert.equal(chart.singles.length, 1);
  assert.equal(chart.selectedY, chart.zero);
  assert.equal(nodeProfile(data, selection(data), data.nodes, 3).price, null);
});

test('all-zero and constant nodal curves have finite geometry and a visible zero reference', () => {
  for (const price of [0, 50, -50]) {
    const data = packet([makeNode('NODE-A', Array(24).fill(price))]);
    const view = nodeProfile(data, selection(data), data.nodes, 24);
    const chart = profileGeometry(view, 250);
    assert.equal(view.price, price);
    assert(view.min <= 0 && view.max >= 0);
    assert(!/NaN|Infinity/.test(chart.paths[0]));
    assert(Number.isFinite(chart.selectedY));
    assert.equal(chart.selectedX, chart.right);
    assert(chart.zero >= chart.top && chart.zero <= chart.bottom);
    if (price === 0) assert.equal(chart.selectedY, chart.zero);
  }
});

test('no hourly observations are never presented as a zero-price curve', () => {
  const data = packet([makeNode('NODE-A', Array(24).fill(null))]);
  const view = nodeProfile(data, selection(data), data.nodes, 1);
  assert.equal(view.price, null);
  assert(view.hours.every(p => p.price === null));
  assert.deepEqual(profileGeometry(view).paths, []);
  assert.equal(profileGeometry(view).selectedY, null);
});

test('unlocated nodes remain usable from the directory without assigning a map location', () => {
  const node = { ...makeNode(), state_code: null, state: '', municipality: '' }, data = packet([node]);
  const view = nodeProfile(data, selection(data), directoryRows(data.nodes, null, '', 1), 1);
  assert.equal(view.outside, false);
  assert.equal(view.hours.length, 24);
  assert.equal(view.node.state_code, null);
});

test('the selected-hour marker follows the two end hours at mobile and desktop widths', () => {
  const data = packet([makeNode()]);
  for (const width of [250, 390, 1024]) {
    const first = profileGeometry(nodeProfile(data, selection(data), data.nodes, 1), width);
    const last = profileGeometry(nodeProfile(data, selection(data), data.nodes, 24), width);
    assert.equal(first.selectedX, first.left);
    assert.equal(last.selectedX, last.right);
    assert.deepEqual(last.hourTicks.map(t => t.hour), [1, 6, 12, 18, 24]);
    assert(first.selectedY > last.selectedY);
  }
});
