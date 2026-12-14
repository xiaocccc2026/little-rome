'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_MARKET_RANGE,
  calculateMarketCoverage,
  getUncoveredHousing,
  gradeRationShortage,
  calculateMarketRations
} = require('../src/market');

function makeHouse(id, x, y, residents = 0, overrides = {}) {
  return { id, x, y, residents, ...overrides };
}

function makeMarket(id, x, y, ration = 0, overrides = {}) {
  return { id, x, y, ration, ...overrides };
}

test('market coverage counts homes in range and uses the default range', () => {
  const housing = [
    makeHouse('near', 0, 0),
    makeHouse('edge', DEFAULT_MARKET_RANGE, 0),
    makeHouse('far', DEFAULT_MARKET_RANGE + 1, 0)
  ];

  assert.deepEqual(calculateMarketCoverage(housing, [makeMarket('market', 0, 0)]), {
    coverageRate: 2 / 3,
    coveredHousing: ['near', 'edge'],
    totalHousing: 3
  });
});

test('custom market ranges combine for coverage and uncovered housing details', () => {
  const housing = [makeHouse('covered', 2, 0), makeHouse('outside', 6, 0, 4)];
  const markets = [makeMarket('small', 0, 0, 0, { coverageRange: 1 }),
    makeMarket('large', 0, 0, 0, { coverageRange: 2 })];

  assert.equal(calculateMarketCoverage(housing, markets).coverageRate, 0.5);
  assert.deepEqual(getUncoveredHousing(housing, markets), [{
    id: 'outside',
    x: 6,
    y: 0,
    residents: 4,
    nearestMarketDistance: 6
  }]);
});

test('empty housing is fully covered and no markets leave all homes uncovered', () => {
  assert.deepEqual(calculateMarketCoverage([], []), {
    coverageRate: 1,
    coveredHousing: [],
    totalHousing: 0
  });
  assert.equal(getUncoveredHousing([makeHouse('home', 1, 2)], [])[0].nearestMarketDistance, null);
});

test('market ration is allocated only to covered homes and reports shortage', () => {
  const result = calculateMarketRations([
    makeHouse('one', 0, 0, 3),
    makeHouse('two', 1, 0, 2),
    makeHouse('outside', 10, 0, 1)
  ], [makeMarket('market', 0, 0, 4, { coverageRange: 1 })]);

  assert.equal(result.supply, 4);
  assert.equal(result.demand, 6);
  assert.equal(result.rationed, 4);
  assert.equal(result.shortage, 2);
  assert.equal(result.rationCoverageRate, 4 / 6);
  assert.equal(result.shortageLevel, 'warning');
  assert.deepEqual(result.housing, [
    { id: 'one', demand: 3, rationed: 3, shortage: 0, marketIds: ['market'] },
    { id: 'two', demand: 2, rationed: 1, shortage: 1, marketIds: ['market'] },
    { id: 'outside', demand: 1, rationed: 0, shortage: 1, marketIds: [] }
  ]);
});

test('ration demand can be set directly and supply from multiple markets is combined', () => {
  const result = calculateMarketRations([
    makeHouse('home', 0, 0, 10, { rationDemand: 5 })
  ], [makeMarket('west', 0, 0, 2), makeMarket('east', 1, 0, 3)]);

  assert.equal(result.demand, 5);
  assert.equal(result.rationed, 5);
  assert.equal(result.shortageLevel, 'none');
});

test('shortage grades use the shortage share of demand', () => {
  assert.equal(gradeRationShortage(0, 10), 'none');
  assert.equal(gradeRationShortage(2.5, 10), 'watch');
  assert.equal(gradeRationShortage(5, 10), 'warning');
  assert.equal(gradeRationShortage(5.1, 10), 'critical');
  assert.equal(gradeRationShortage(0, 0), 'none');
});

test('negative and non-finite quantities, coordinates and ranges are rejected', () => {
  for (const invalid of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateMarketRations(
      [makeHouse('home', 0, 0, invalid)],
      []
    ), RangeError);
    assert.throws(() => calculateMarketRations(
      [],
      [makeMarket('market', 0, 0, invalid)]
    ), RangeError);
    assert.throws(() => gradeRationShortage(invalid, 1), RangeError);
    assert.throws(() => calculateMarketCoverage(
      [makeHouse('home', 0, 0)],
      [makeMarket('market', 0, 0, 0, { coverageRange: invalid })]
    ), RangeError);
  }
  assert.throws(() => calculateMarketCoverage([makeHouse('home', NaN, 0)], []), RangeError);
});

test('duplicate housing and market ids are rejected', () => {
  assert.throws(() => calculateMarketCoverage([
    makeHouse('same', 0, 0), makeHouse('same', 1, 0)
  ], []), /Duplicate housing id/);
  assert.throws(() => calculateMarketCoverage([], [
    makeMarket('same', 0, 0), makeMarket('same', 1, 0)
  ]), /Duplicate market id/);
});

test('coverage and ration calculations do not mutate inputs', () => {
  const housing = [makeHouse('home', 0, 0, 3)];
  const markets = [makeMarket('market', 0, 0, 2)];
  const before = structuredClone({ housing, markets });

  calculateMarketCoverage(housing, markets);
  getUncoveredHousing(housing, markets);
  calculateMarketRations(housing, markets);

  assert.deepEqual({ housing, markets }, before);
});
