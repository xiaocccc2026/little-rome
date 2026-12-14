'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeWalkerService, DEFAULT_RANGE, DEFAULT_DECAY_PER_TILE } = require('../src/walker-service');

function makeBuilding(id, x, y) {
  return { id, x, y };
}

function makeWalker(id, x, y, service) {
  return { id, x, y, service };
}

test('nearest walker by Manhattan distance', () => {
  const buildings = [makeBuilding('b1', 5, 5)];
  const walkers = [
    makeWalker('w1', 3, 5, 'fire'), // distance 2
    makeWalker('w2', 10, 5, 'fire') // distance 5
  ];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.buildings[0].services.fire.covered, true);
  assert.equal(result.buildings[0].services.fire.distance, 2);
  assert.equal(result.buildings[0].services.fire.walkerId, 'w1');
  assert.equal(result.buildings[0].services.fire.strength, 1 - 2 * DEFAULT_DECAY_PER_TILE);
});

test('tie distance uses walker input order', () => {
  const buildings = [makeBuilding('b1', 5, 5)];
  const walkers = [
    makeWalker('w1', 3, 5, 'fire'), // distance 2
    makeWalker('w2', 7, 5, 'fire')  // distance 2
  ];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.buildings[0].services.fire.walkerId, 'w1');
});

test('walker outside range is not covered', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [
    makeWalker('w1', 10, 0, 'fire') // distance 10, range default 6
  ];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.buildings[0].services.fire.covered, false);
  assert.equal(result.buildings[0].services.fire.strength, 0);
  assert.equal(result.buildings[0].services.fire.distance, null);
  assert.equal(result.buildings[0].services.fire.walkerId, null);
});

test('decay reduces strength to zero at boundary', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [
    makeWalker('w1', 5, 5, 'fire') // distance 10, decay 0.1 -> strength 0
  ];
  const options = { range: 20, decayPerTile: 0.1 };

  const result = analyzeWalkerService(buildings, walkers, options);

  assert.equal(result.buildings[0].services.fire.covered, true);
  assert.equal(result.buildings[0].services.fire.strength, 0);
  assert.equal(result.buildings[0].services.fire.distance, 10);
});

test('decay never negative (clamped at zero)', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [
    makeWalker('w1', 10, 10, 'fire') // distance 20, decay 0.1 -> strength -1 -> clamped to 0
  ];
  const options = { range: 30, decayPerTile: 0.1 };

  const result = analyzeWalkerService(buildings, walkers, options);

  assert.equal(result.buildings[0].services.fire.strength, 0);
});

test('multiple services tracked independently', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [
    makeWalker('w1', 1, 0, 'fire'),   // fire distance 1
    makeWalker('w2', 0, 2, 'water'),  // water distance 2
    makeWalker('w3', 2, 0, 'market')  // market distance 2
  ];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.buildings[0].services.fire.distance, 1);
  assert.equal(result.buildings[0].services.water.distance, 2);
  assert.equal(result.buildings[0].services.market.distance, 2);
});

test('services sorted in dictionary order', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [
    makeWalker('w1', 1, 0, 'water'),
    makeWalker('w2', 0, 1, 'fire'),
    makeWalker('w3', 1, 1, 'market')
  ];

  const result = analyzeWalkerService(buildings, walkers);

  const serviceKeys = Object.keys(result.buildings[0].services);
  assert.deepEqual(serviceKeys, ['fire', 'market', 'water']);
});

test('empty buildings returns summary with coverageRate 1', () => {
  const buildings = [];
  const walkers = [makeWalker('w1', 0, 0, 'fire')];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.buildings.length, 0);
  assert.equal(result.summary.buildingCount, 0);
  assert.equal(result.summary.walkerCount, 1);
  assert.equal(result.summary.services.fire.coverageRate, 1);
  assert.equal(result.summary.services.fire.coveredCount, 0);
  assert.equal(result.summary.services.fire.averageStrength, 0);
});

test('empty walkers means no services', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [];

  const result = analyzeWalkerService(buildings, walkers);

  // No services when no walkers
  assert.deepEqual(result.buildings[0].services, {});
  assert.equal(result.summary.buildingCount, 1);
  assert.equal(result.summary.walkerCount, 0);
  assert.deepEqual(result.summary.services, {});
});

test('invalid buildings array throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService(null, [], {}),
    /buildings must be an array/
  );
});

test('invalid walkers array throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([], null, {}),
    /walkers must be an array/
  );
});

test('building missing id throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ x: 0, y: 0 }], [], {}),
    /buildings\[0\].id must be a non-empty string/
  );
});

test('building empty id throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: '', x: 0, y: 0 }], [], {}),
    /buildings\[0\].id must be a non-empty string/
  );
});

test('duplicate building id throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([
      { id: 'b1', x: 0, y: 0 },
      { id: 'b1', x: 1, y: 1 }
    ], [], {}),
    /Duplicate building id: b1/
  );
});

test('building negative coordinate throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: -1, y: 0 }], [], {}),
    /buildings\[0\].x must be a non-negative integer/
  );
});

test('building non-integer coordinate throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0.5, y: 0 }], [], {}),
    /buildings\[0\].x must be a non-negative integer/
  );
});

test('walker missing id throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([], [{ x: 0, y: 0, service: 'fire' }], {}),
    /walkers\[0\].id must be a non-empty string/
  );
});

test('walker empty service throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([], [{ id: 'w1', x: 0, y: 0, service: '' }], {}),
    /walkers\[0\].service must be a non-empty string/
  );
});

test('duplicate walker id throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([], [
      { id: 'w1', x: 0, y: 0, service: 'fire' },
      { id: 'w1', x: 1, y: 1, service: 'water' }
    ], {}),
    /Duplicate walker id: w1/
  );
});

test('options.range invalid (zero) throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0, y: 0 }], [{ id: 'w1', x: 0, y: 0, service: 'fire' }], { range: 0 }),
    /options.range must be a positive finite number/
  );
});

test('options.range invalid (negative) throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0, y: 0 }], [{ id: 'w1', x: 0, y: 0, service: 'fire' }], { range: -1 }),
    /options.range must be a positive finite number/
  );
});

test('options.range invalid (NaN) throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0, y: 0 }], [{ id: 'w1', x: 0, y: 0, service: 'fire' }], { range: NaN }),
    /options.range must be a positive finite number/
  );
});

test('options.decayPerTile invalid (negative) throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0, y: 0 }], [{ id: 'w1', x: 0, y: 0, service: 'fire' }], { decayPerTile: -0.1 }),
    /options.decayPerTile must be a finite number between 0 and 1/
  );
});

test('options.decayPerTile invalid (>1) throws RangeError', () => {
  assert.throws(
    () => analyzeWalkerService([{ id: 'b1', x: 0, y: 0 }], [{ id: 'w1', x: 0, y: 0, service: 'fire' }], { decayPerTile: 1.5 }),
    /options.decayPerTile must be a finite number between 0 and 1/
  );
});

test('options invalid type throws TypeError', () => {
  assert.throws(
    () => analyzeWalkerService([], [], 'not an object'),
    /options must be an object/
  );
});

test('analysis does not mutate input arrays', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [makeWalker('w1', 1, 0, 'fire')];
  const buildingsBefore = structuredClone(buildings);
  const walkersBefore = structuredClone(walkers);

  analyzeWalkerService(buildings, walkers);

  assert.deepEqual(buildings, buildingsBefore);
  assert.deepEqual(walkers, walkersBefore);
});

test('analysis does not mutate input objects', () => {
  const buildings = [{ id: 'b1', x: 0, y: 0 }];
  const walkers = [{ id: 'w1', x: 1, y: 0, service: 'fire' }];
  const buildingsBefore = structuredClone(buildings);
  const walkersBefore = structuredClone(walkers);

  analyzeWalkerService(buildings, walkers);

  assert.deepEqual(buildings, buildingsBefore);
  assert.deepEqual(walkers, walkersBefore);
});

test('default range and decayPerTile applied when not specified', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [makeWalker('w1', 6, 0, 'fire')]; // distance 6 = default range

  const result = analyzeWalkerService(buildings, walkers);

  // distance 6 is exactly at default range, should be covered
  assert.equal(result.buildings[0].services.fire.covered, true);
  assert.equal(result.buildings[0].services.fire.distance, 6);
  // strength = 1 - 6 * 0.1 = 0.4 (floating point)
  assert.ok(Math.abs(result.buildings[0].services.fire.strength - 0.4) < 1e-10);
});

test('custom range extends coverage', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [makeWalker('w1', 10, 0, 'fire')]; // distance 10
  const options = { range: 15 };

  const result = analyzeWalkerService(buildings, walkers, options);

  assert.equal(result.buildings[0].services.fire.covered, true);
  assert.equal(result.buildings[0].services.fire.distance, 10);
});

test('custom decayPerTile affects strength', () => {
  const buildings = [makeBuilding('b1', 0, 0)];
  const walkers = [makeWalker('w1', 2, 0, 'fire')]; // distance 2
  const options = { decayPerTile: 0.2 };

  const result = analyzeWalkerService(buildings, walkers, options);

  // strength = 1 - 2 * 0.2 = 0.6
  assert.equal(result.buildings[0].services.fire.strength, 0.6);
});

test('summary averageStrength is zero when no buildings covered', () => {
  const buildings = [makeBuilding('b1', 10, 10)];
  const walkers = [makeWalker('w1', 0, 0, 'fire')]; // distance 20, outside default range
  const options = { range: 5 };

  const result = analyzeWalkerService(buildings, walkers, options);

  assert.equal(result.summary.services.fire.coveredCount, 0);
  assert.equal(result.summary.services.fire.averageStrength, 0);
});

test('summary coverageRate for empty buildings is 1', () => {
  const buildings = [];
  const walkers = [makeWalker('w1', 0, 0, 'fire')];

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.summary.services.fire.coverageRate, 1);
});

test('multiple buildings summary aggregates correctly', () => {
  const buildings = [
    makeBuilding('b1', 0, 0),
    makeBuilding('b2', 2, 0),
    makeBuilding('b3', 10, 0)
  ];
  const walkers = [makeWalker('w1', 1, 0, 'fire')]; // b1: dist 1, b2: dist 1, b3: dist 9

  const result = analyzeWalkerService(buildings, walkers);

  assert.equal(result.summary.services.fire.coveredCount, 2);
  assert.equal(result.summary.services.fire.coverageRate, 2 / 3);
  // b1 strength = 0.9, b2 strength = 0.9, average = 0.9
  assert.equal(result.summary.services.fire.averageStrength, 0.9);
});