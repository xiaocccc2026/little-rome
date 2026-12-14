'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CART_NODE_TYPES, analyzeCartLogistics } = require('../src/cart-logistics');

test('exports frozen cart node types', () => {
  assert.deepEqual(CART_NODE_TYPES, [
    'dock', 'granary', 'warehouse', 'farm', 'workshop', 'market'
  ]);
  assert.equal(Object.isFrozen(CART_NODE_TYPES), true);
});

test('classifies import, export, and internal routes without storing goods at docks', () => {
  const { routes } = analyzeCartLogistics([
    { id: 'import', fromType: 'dock', toType: 'granary', good: 'grain', quantity: 5, distance: 2 },
    { id: 'export', fromType: 'warehouse', toType: 'dock', good: 'pottery', quantity: 5, distance: 2 },
    { id: 'internal', fromType: 'farm', toType: 'market', good: 'grain', quantity: 5, distance: 2 }
  ]);

  assert.deepEqual(routes.map(({ kind, transshipment, storageAtDock }) => ({
    kind, transshipment, storageAtDock
  })), [
    { kind: 'import', transshipment: true, storageAtDock: 0 },
    { kind: 'export', transshipment: true, storageAtDock: 0 },
    { kind: 'internal', transshipment: false, storageAtDock: 0 }
  ]);
});

test('calculates full and partial cart loads, including zero quantity', () => {
  const { routes } = analyzeCartLogistics([
    { id: 'exact', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 200, distance: 0 },
    { id: 'partial', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 201, distance: 0 },
    { id: 'empty', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 0, distance: 0 }
  ], { cartCapacity: 100 });

  assert.deepEqual(routes.map(({ trips, lastTripLoad }) => ({ trips, lastTripLoad })), [
    { trips: 2, lastTripLoad: 100 },
    { trips: 3, lastTripLoad: 1 },
    { trips: 0, lastTripLoad: 0 }
  ]);
});

test('calculates round trips, cart-months, and monthly cart requirements', () => {
  const { routes } = analyzeCartLogistics([
    { id: 'one-cart', fromType: 'farm', toType: 'market', good: 'grain', quantity: 1, distance: 5 },
    { id: 'three-carts', fromType: 'farm', toType: 'market', good: 'grain', quantity: 201, distance: 5 },
    { id: 'idle', fromType: 'farm', toType: 'market', good: 'grain', quantity: 0, distance: 50 }
  ], { cartCapacity: 100, speed: 20 });

  assert.deepEqual(routes.map(({ roundTripMonths, cartMonths, cartsNeeded }) => ({
    roundTripMonths, cartMonths, cartsNeeded
  })), [
    { roundTripMonths: 0.5, cartMonths: 0.5, cartsNeeded: 1 },
    { roundTripMonths: 0.5, cartMonths: 1.5, cartsNeeded: 2 },
    { roundTripMonths: 5, cartMonths: 0, cartsNeeded: 0 }
  ]);
});

test('uses defaults and aggregates route and good summaries', () => {
  const result = analyzeCartLogistics([
    { id: 'a', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 150, distance: 10 },
    { id: 'b', fromType: 'warehouse', toType: 'market', good: 'tools', quantity: 50, distance: 5 }
  ]);

  assert.equal(result.summary.routeCount, 2);
  assert.equal(result.summary.totalQuantity, 200);
  assert.equal(result.summary.totalTrips, 3);
  assert.equal(result.summary.totalCartMonths, 2.5);
  assert.deepEqual(result.summary.byGood, [
    { good: 'grain', quantity: 150, trips: 2 },
    { good: 'tools', quantity: 50, trips: 1 }
  ]);
});

test('sorts goods by quantity descending then name and keeps goods aggregated', () => {
  const { summary } = analyzeCartLogistics([
    { id: 'z1', fromType: 'farm', toType: 'granary', good: 'zeta', quantity: 5, distance: 1 },
    { id: 'beta', fromType: 'farm', toType: 'granary', good: 'beta', quantity: 10, distance: 1 },
    { id: 'alpha', fromType: 'farm', toType: 'granary', good: 'alpha', quantity: 10, distance: 1 },
    { id: 'z2', fromType: 'farm', toType: 'granary', good: 'zeta', quantity: 5, distance: 1 }
  ]);

  assert.deepEqual(summary.byGood, [
    { good: 'alpha', quantity: 10, trips: 1 },
    { good: 'beta', quantity: 10, trips: 1 },
    { good: 'zeta', quantity: 10, trips: 2 }
  ]);
});

test('selects the first route when bottleneck cart-months tie', () => {
  const { summary } = analyzeCartLogistics([
    { id: 'first', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 100, distance: 10 },
    { id: 'second', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 100, distance: 10 }
  ]);

  assert.equal(summary.bottleneckRouteId, 'first');
});

test('returns zeroed summary for no routes or routes with no cart-months', () => {
  assert.deepEqual(analyzeCartLogistics([]), {
    routes: [],
    summary: {
      routeCount: 0,
      totalQuantity: 0,
      totalTrips: 0,
      totalCartMonths: 0,
      byGood: [],
      bottleneckRouteId: null
    }
  });
  assert.equal(analyzeCartLogistics([
    { id: 'zero', fromType: 'farm', toType: 'market', good: 'grain', quantity: 1, distance: 0 }
  ]).summary.bottleneckRouteId, null);
});

test('rejects invalid route collections, route fields, node types, and dock-to-dock routes', () => {
  for (const routes of [null, {}, 'route']) {
    assert.throws(() => analyzeCartLogistics(routes), TypeError);
  }
  const valid = {
    id: 'route', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 1, distance: 1
  };
  for (const route of [null, [], 'route']) {
    assert.throws(() => analyzeCartLogistics([route]), TypeError);
  }
  for (const change of [
    { id: '' }, { id: '  ' }, { good: '' }, { fromType: 'unknown' },
    { toType: 'unknown' }, { fromType: 'dock', toType: 'dock' }
  ]) {
    assert.throws(() => analyzeCartLogistics([{ ...valid, ...change }]));
  }
});

test('rejects invalid quantities, distances, and duplicate identifiers', () => {
  const valid = {
    id: 'route', fromType: 'farm', toType: 'granary', good: 'grain', quantity: 1, distance: 1
  };
  for (const [field, values] of [
    ['quantity', [-1, NaN, Infinity, '1']],
    ['distance', [-1, NaN, Infinity, '1']]
  ]) {
    for (const value of values) {
      assert.throws(() => analyzeCartLogistics([{ ...valid, [field]: value }]));
    }
  }
  assert.throws(() => analyzeCartLogistics([valid, { ...valid }]), /Duplicate/);
});

test('rejects invalid options and non-finite computed totals', () => {
  for (const options of [null, [], 'options']) {
    assert.throws(() => analyzeCartLogistics([], options), TypeError);
  }
  for (const [field, values] of [
    ['cartCapacity', [0, -1, NaN, Infinity, '100']],
    ['speed', [0, -1, NaN, Infinity, '20']]
  ]) {
    for (const value of values) {
      assert.throws(() => analyzeCartLogistics([], { [field]: value }));
    }
  }
  assert.throws(() => analyzeCartLogistics([
    { id: 'overflow', fromType: 'farm', toType: 'market', good: 'grain', quantity: 1, distance: Number.MAX_VALUE }
  ], { speed: Number.MIN_VALUE }), /roundTripMonths/);
});

test('does not modify routes or options', () => {
  const routes = [{
    id: 'route',
    fromType: 'farm',
    toType: 'market',
    good: 'grain',
    quantity: 125,
    distance: 4
  }];
  const options = { cartCapacity: 50, speed: 10 };
  const routesBefore = structuredClone(routes);
  const optionsBefore = structuredClone(options);

  analyzeCartLogistics(routes, options);

  assert.deepEqual(routes, routesBefore);
  assert.deepEqual(options, optionsBefore);
});
