// Synthetic nodes exercise user-visible filter transitions without live data or browser dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const { filterNodes, reconcileFilters, emptyFilterRecovery, directoryRows, systemLabel } = require('../mem-monitor/mapa.js');

const node = (id, system, state, voltage, price, name) => ({
  id, name, system, state_code: state, state: state === '19' ? 'Nuevo León' : state === '03' ? 'Baja California Sur' : '',
  municipality: 'Municipio de prueba', voltage, pml: [price, ...Array(23).fill(price + 10)],
});
const fixtures = () => [
  node('TEST-SIN-A', 'SIN', '19', 400, -20, 'Nodo de prueba Ámbar'),
  { ...node('TEST-SIN-B', 'SIN', '19', null, 0, 'Nodo de prueba B'), voltage_raw: '230/400', voltage_levels: [230, 400] },
  node('TEST-SIN-C', 'SIN', '02', 230, 40, 'Nodo de prueba C'),
  node('TEST-BCS-A', 'BCS', '03', 230, 60, 'Nodo de prueba D'),
  node('TEST-BCS-B', 'BCS', '03', 115, 80, 'Nodo de prueba E'),
  node('TEST-UNKNOWN', 'SIN', null, null, 10, 'Nodo de prueba sin ubicación'),
];

test('Nuevo León → BCS removes only the incompatible state and exposes the BCS nodes', () => {
  const nodes = fixtures();
  const previous = reconcileFilters(nodes, 'all', 'all', '19');
  assert.equal(previous.selected, '19');
  const next = reconcileFilters(nodes, 'BCS', 'all', previous.selected);
  assert.equal(next.selected, null);
  assert.equal(next.removedState, '19');
  assert.deepEqual(next.nodes.map(n => n.id), ['TEST-BCS-A', 'TEST-BCS-B']);
  assert.equal(directoryRows(next.nodes, next.selected, '', 1).length, 2);
  assert.equal(systemLabel('BCS'), 'BCS · Baja California Sur');
});

test('a compatible state survives a system/tension change, including compound voltage', () => {
  const next = reconcileFilters(fixtures(), 'SIN', '400', '19');
  assert.equal(next.selected, '19');
  assert.equal(next.removedState, null);
  assert.deepEqual(next.nodes.map(n => n.id), ['TEST-SIN-A', 'TEST-SIN-B']);
  assert.deepEqual(next.nodes.map(n => n.pml[0]), [-20, 0]);
});

test('a voltage change clears a state that has no compatible nodes without emptying the whole system', () => {
  const nodes = fixtures();
  assert.equal(reconcileFilters(nodes, 'SIN', 'all', '02').selected, '02');
  const next = reconcileFilters(nodes, 'SIN', '400', '02');
  assert.equal(next.selected, null);
  assert.equal(next.removedState, '02');
  assert.equal(next.nodes.length, 2);
  assert.equal(emptyFilterRecovery(nodes, 'SIN', '400'), null);
});

test('BCS + 400 kV offers a voltage-only recovery and retains BCS', () => {
  const nodes = fixtures();
  const empty = reconcileFilters(nodes, 'BCS', '400', '03');
  assert.equal(empty.selected, null);
  assert.equal(empty.nodes.length, 0);
  const recovery = emptyFilterRecovery(nodes, 'BCS', '400');
  assert.deepEqual(recovery, { system: 'BCS', voltage: 'all', label: 'Ver todos los niveles de tensión' });
  assert.deepEqual(filterNodes(nodes, recovery.system, recovery.voltage).map(n => n.id), ['TEST-BCS-A', 'TEST-BCS-B']);
});

test('a system without nodes can be widened while retaining the requested voltage', () => {
  const nodes = fixtures();
  const recovery = emptyFilterRecovery(nodes, 'BCA', '400');
  assert.deepEqual(recovery, { system: 'all', voltage: '400', label: 'Ver todos los sistemas' });
  assert.equal(filterNodes(nodes, recovery.system, recovery.voltage).length, 2);
});

test('recovery names both filters when both must change and never invents an available result', () => {
  const nodes = [node('TEST-ONLY', 'SIN', '19', 230, 20, 'Nodo de prueba único')];
  assert.deepEqual(emptyFilterRecovery(nodes, 'BCS', '400'), {
    system: 'all', voltage: 'all', label: 'Ver todos los sistemas y tensiones',
  });
  assert.equal(emptyFilterRecovery([], 'BCS', '400'), null);
});

test('directory search preserves geographic filters and upstream map nodes/prices', () => {
  const nodes = fixtures();
  const original = structuredClone(nodes);
  const context = reconcileFilters(nodes, 'SIN', '400', '19');
  assert.deepEqual(directoryRows(context.nodes, context.selected, '  AMBAR  ', 1).map(n => n.id), ['TEST-SIN-A']);
  assert.equal(directoryRows(context.nodes, context.selected, 'sin coincidencias', 1).length, 0);
  assert.equal(context.nodes.length, 2);
  assert.equal(context.selected, '19');
  assert.deepEqual(nodes, original);
  assert.deepEqual(directoryRows(context.nodes, context.selected, '', 1).map(n => n.id), ['TEST-SIN-B', 'TEST-SIN-A']);
});

test('unlocated nodes remain in the directory until a state filter is applied', () => {
  const context = reconcileFilters(fixtures(), 'SIN', 'all', null);
  assert.equal(context.nodes.some(n => n.id === 'TEST-UNKNOWN'), true);
  assert.deepEqual(directoryRows(context.nodes, null, 'sin ubicación', 1).map(n => n.id), ['TEST-UNKNOWN']);
  assert.equal(directoryRows(context.nodes, '19', 'sin ubicación', 1).length, 0);
});
