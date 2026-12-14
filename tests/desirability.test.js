'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DESIRABILITY_RADIUS,
  BUILDING_DESIRABILITY,
  calculateDesirability,
  getDesirabilityTier
} = require('../src/desirability');

function makeCity(width, height) {
  return {
    grid: Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ housing: null })))
  };
}

function makeBuilding(id, type, x, y) {
  return { id, type, x, y };
}

test('positive desirability from temple and garden', () => {
  const city = makeCity(5, 1);
  city.grid[0][2].housing = { residents: 10 };

  const result = calculateDesirability(city, [
    makeBuilding('temple-1', 'small_temple_ceres', 0, 0),
    makeBuilding('garden-1', 'gardens', 4, 0)
  ]);

  assert.equal(result.desirability.length, 1);
  const home = result.desirability[0];
  assert.equal(home.x, 2);
  assert.equal(home.y, 0);
  // Distance to temple: 2, to garden: 2
  // Temple base 4 at dist 2: 4 * (1 - 2/10) = 3.2 -> 3
  // Garden base 3 at dist 2: 3 * (1 - 2/10) = 2.4 -> 2
  // Total: 5
  assert.equal(home.score, 5);
  assert.equal(home.tier, 'unattractive');
});

test('negative desirability from industrial and warehouse', () => {
  const city = makeCity(5, 1);
  city.grid[0][2].housing = { residents: 10 };

  const result = calculateDesirability(city, [
    makeBuilding('warehouse-1', 'warehouse', 0, 0),
    makeBuilding('iron-mine', 'iron_mine', 4, 0)
  ]);

  assert.equal(result.desirability.length, 1);
  const home = result.desirability[0];
  // Warehouse -5 at dist 2: -5 * (1 - 2/10) = -4
  // Iron mine -6 at dist 2: -6 * (1 - 2/10) = -4.8 -> -5
  // Total: -9
  assert.equal(home.score, -9);
  assert.equal(home.tier, 'undesirable');
});

test('desirability tiers are assigned correctly', () => {
  const tiers = [
    { score: 100, tier: 'optimal' },
    { score: 80, tier: 'optimal' },
    { score: 79, tier: 'desirable' },
    { score: 60, tier: 'desirable' },
    { score: 59, tier: 'average' },
    { score: 40, tier: 'average' },
    { score: 39, tier: 'poor' },
    { score: 20, tier: 'poor' },
    { score: 19, tier: 'unattractive' },
    { score: 0, tier: 'unattractive' },
    { score: -1, tier: 'undesirable' },
    { score: -20, tier: 'undesirable' },
    { score: -21, tier: 'abysmal' },
    { score: -100, tier: 'abysmal' }
  ];

  for (const { score, tier } of tiers) {
    assert.equal(getDesirabilityTier(score), tier);
  }
});

test('distance falloff and radius limit', () => {
  const city = makeCity(15, 1);
  city.grid[0][10].housing = { residents: 5 };

  const result = calculateDesirability(city, [
    makeBuilding('plaza-1', 'plaza', 0, 0)
  ]);

  const home = result.desirability[0];
  // Plaza base 4, distance 10: 4 * (1 - 10/10) = 0
  assert.equal(home.score, 0);
  assert.equal(home.tier, 'unattractive');
});

test('validation rejects negative coordinates', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('invalid', 'plaza', -1, 0)
  ]), /Building x must be a non-negative integer/);

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('invalid', 'plaza', 0, -1)
  ]), /Building y must be a non-negative integer/);
});

test('validation rejects non-finite coordinates', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  for (const x of [NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateDesirability(city, [
      makeBuilding('invalid', 'plaza', x, 0)
    ]), /Building x must be a non-negative integer/);
  }
});

test('validation rejects buildings outside city bounds', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('outside', 'plaza', 5, 0)
  ]), /Building outside is outside the city/);

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('outside', 'plaza', 0, 5)
  ]), /Building outside is outside the city/);
});

test('validation rejects duplicate building ids', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('same', 'plaza', 0, 0),
    makeBuilding('same', 'gardens', 4, 4)
  ]), /Duplicate building id: same/);
});

test('validation rejects unknown building type', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  assert.throws(() => calculateDesirability(city, [
    makeBuilding('invalid', 'unknown_building', 0, 0)
  ]), /Unknown building type: unknown_building/);
});

test('validation rejects invalid city grid', () => {
  assert.throws(() => calculateDesirability(null, []), /A city with a rectangular grid is required/);
  assert.throws(() => calculateDesirability({}, []), /A city with a rectangular grid is required/);
  assert.throws(() => calculateDesirability({ grid: [] }, []), /A city with a rectangular grid is required/);
  assert.throws(() => calculateDesirability({ grid: [[]] }, []), /A city with a rectangular grid is required/);
  assert.throws(() => calculateDesirability({ grid: [[], []] }, []), /A city with a rectangular grid is required/);
  assert.throws(() => calculateDesirability({ grid: [[{}, {}], [{}]] }, []), /A city with a rectangular grid is required/);
});

test('validation rejects non-array buildings', () => {
  const city = makeCity(5, 5);
  city.grid[2][2].housing = { residents: 1 };

  assert.throws(() => calculateDesirability(city, null), /buildings must be an array/);
  assert.throws(() => calculateDesirability(city, 'not-array'), /buildings must be an array/);
  assert.throws(() => calculateDesirability(city, {}), /buildings must be an array/);
});

test('desirability calculation does not mutate city or building inputs', () => {
  const city = makeCity(5, 1);
  city.grid[0][2].housing = { residents: 10 };
  const buildings = [
    makeBuilding('plaza-1', 'plaza', 0, 0),
    makeBuilding('garden-1', 'gardens', 4, 0)
  ];
  const beforeCity = structuredClone(city);
  const beforeBuildings = structuredClone(buildings);

  calculateDesirability(city, buildings);

  assert.deepEqual(city, beforeCity);
  assert.deepEqual(buildings, beforeBuildings);
});

test('multiple homes get individual desirability scores', () => {
  const city = makeCity(5, 1);
  city.grid[0][1].housing = { residents: 5 };
  city.grid[0][3].housing = { residents: 5 };

  const result = calculateDesirability(city, [
    makeBuilding('plaza-1', 'plaza', 0, 0)
  ]);

  assert.equal(result.desirability.length, 2);
  // Home at x=1, dist=1: 4 * (1 - 1/10) = 3.6 -> 4
  // Home at x=3, dist=3: 4 * (1 - 3/10) = 2.8 -> 3
  assert.equal(result.desirability[0].score, 4);
  assert.equal(result.desirability[1].score, 3);
});

test('buildings with zero desirability have no effect', () => {
  const city = makeCity(3, 1);
  city.grid[0][1].housing = { residents: 5 };

  const result = calculateDesirability(city, [
    makeBuilding('road-1', 'road', 0, 0)
  ]);

  assert.equal(result.desirability[0].score, 0);
  assert.equal(result.desirability[0].tier, 'unattractive');
});