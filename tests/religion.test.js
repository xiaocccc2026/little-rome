'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { GODS } = require('../src/public');
const {
  TEMPLE_COVERAGE_RANGE,
  calculateReligion
} = require('../src/religion');

function makeCity(width, height) {
  return {
    grid: Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ housing: null })))
  };
}

function makeTemple(id, god, x, y, overrides = {}) {
  return { id, god, x, y, ...overrides };
}

test('religion coverage uses each god temple range and counts covered homes', () => {
  const city = makeCity(5, 2);
  city.grid[0][1].housing = { residents: 10 };
  city.grid[1][4].housing = { residents: 5 };

  const result = calculateReligion(city, [
    makeTemple('ceres-temple', 'Ceres', 0, 0, { coverageRange: 1 })
  ]);

  assert.deepEqual(result.coverageByGod.Ceres, {
    coveredHomes: 1,
    totalHomes: 2,
    coverageRate: 0.5
  });
  assert.equal(result.coverageByGod.Mars.coveredHomes, 0);
  assert.equal(result.wrathRiskByGod.Ceres, 'medium');
});

test('unworshipped gods are listed in the canonical five-god order', () => {
  const city = makeCity(1, 1);
  const result = calculateReligion(city, [
    makeTemple('venus-temple', 'Venus', 0, 0),
    makeTemple('mars-temple', 'Mars', 0, 0)
  ]);

  assert.deepEqual(GODS, ['Ceres', 'Neptune', 'Mercury', 'Mars', 'Venus']);
  assert.deepEqual(result.unworshippedGods, ['Ceres', 'Neptune', 'Mercury']);
});

test('wrath risk is high without a temple and low when all homes are covered', () => {
  const city = makeCity(2, 1);
  city.grid[0][0].housing = { residents: 3 };
  city.grid[0][1].housing = { residents: 4 };

  const result = calculateReligion(city, [
    makeTemple('ceres-temple', 'Ceres', 0, 0),
    makeTemple('neptune-temple', 'Neptune', 0, 0),
    makeTemple('mercury-temple', 'Mercury', 0, 0),
    makeTemple('mars-temple', 'Mars', 0, 0),
    makeTemple('venus-temple', 'Venus', 0, 0)
  ]);

  assert.deepEqual(Object.values(result.wrathRiskByGod), ['low', 'low', 'low', 'low', 'low']);
  assert.equal(result.wrathRiskByGod.Ceres, 'low');
});

test('multiple temples dedicated to one god provide combined coverage', () => {
  const city = makeCity(5, 1);
  for (const x of [0, 2, 4]) city.grid[0][x].housing = { residents: 1 };

  const result = calculateReligion(city, [
    makeTemple('ceres-west', 'Ceres', 0, 0, { coverageRange: 0 }),
    makeTemple('ceres-east', 'Ceres', 4, 0, { coverageRange: 0 })
  ]);

  assert.equal(result.coverageByGod.Ceres.coveredHomes, 2);
  assert.equal(result.wrathRiskByGod.Ceres, 'medium');
});

test('religion calculation does not mutate the city or temple inputs', () => {
  const city = makeCity(2, 1);
  city.grid[0][1].housing = { residents: 7 };
  const temples = [makeTemple('ceres-temple', 'Ceres', 0, 0)];
  const before = structuredClone({ city, temples });

  calculateReligion(city, temples);

  assert.deepEqual({ city, temples }, before);
});

test('negative, non-finite and out-of-bounds temple positions are rejected', () => {
  const city = makeCity(2, 2);
  for (const x of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateReligion(city, [
      makeTemple('invalid', 'Ceres', x, 0)
    ]), /Temple x must be a non-negative integer/);
  }
  assert.throws(() => calculateReligion(city, [
    makeTemple('outside', 'Ceres', 2, 0)
  ]), /outside the city/);
});

test('duplicate temple IDs, invalid gods and invalid ranges are rejected', () => {
  const city = makeCity(2, 1);
  assert.throws(() => calculateReligion(city, [
    makeTemple('same', 'Ceres', 0, 0),
    makeTemple('same', 'Mars', 1, 0)
  ]), /Duplicate temple id: same/);
  assert.throws(() => calculateReligion(city, [
    makeTemple('invalid-god', 'Apollo', 0, 0)
  ]), /Temple god/);
  for (const coverageRange of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateReligion(city, [
      makeTemple('invalid-range', 'Ceres', 0, 0, { coverageRange })
    ]), /coverageRange must be a non-negative finite number/);
  }
});

test('default temple coverage range matches public temple specifications', () => {
  const city = makeCity(TEMPLE_COVERAGE_RANGE + 2, 1);
  city.grid[0][TEMPLE_COVERAGE_RANGE + 1].housing = { residents: 1 };
  const result = calculateReligion(city, [
    makeTemple('ceres-temple', 'Ceres', 0, 0)
  ]);

  assert.equal(result.coverageByGod.Ceres.coveredHomes, 0);
});
