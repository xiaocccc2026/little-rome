'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  settleGranaryMonth,
  foodShortageWarning,
  marketRationCoverage
} = require('../src/food');

test('settleGranaryMonth applies incoming, spoilage, then consumption', () => {
  const result = settleGranaryMonth({
    stock: 1000, incoming: 500, consumption: 300, spoilageRate: 0.1, capacity: 2400
  });
  assert.equal(result.spoiled, 150);
  assert.equal(result.consumed, 300);
  assert.equal(result.stock, 1050);
  assert.equal(result.shortage, 0);
  assert.equal(result.overflow, 0);
});

test('settleGranaryMonth caps at capacity and reports overflow', () => {
  const result = settleGranaryMonth({ stock: 2000, incoming: 1000, capacity: 2400 });
  assert.equal(result.overflow, 600);
  assert.equal(result.stock, 2400);
  assert.equal(result.fillRate, 1);
});

test('settleGranaryMonth reports shortage when consumption exceeds stock', () => {
  const result = settleGranaryMonth({ stock: 100, consumption: 250 });
  assert.equal(result.consumed, 100);
  assert.equal(result.shortage, 150);
  assert.equal(result.stock, 0);
});

test('settleGranaryMonth validates input and does not mutate it', () => {
  const input = { stock: 100, incoming: 50, consumption: 10, spoilageRate: 0 };
  settleGranaryMonth(input);
  assert.deepEqual(input, { stock: 100, incoming: 50, consumption: 10, spoilageRate: 0 });
  assert.throws(() => settleGranaryMonth({ stock: -1 }), RangeError);
  assert.throws(() => settleGranaryMonth({ stock: NaN }), RangeError);
  assert.throws(() => settleGranaryMonth({ stock: 1, spoilageRate: 2 }), RangeError);
  assert.throws(() => settleGranaryMonth({ stock: 1, capacity: 0 }), RangeError);
});

test('foodShortageWarning grades months remaining', () => {
  assert.equal(foodShortageWarning({ stock: 900, monthlyConsumption: 300 }).level, 'none');
  assert.equal(foodShortageWarning({ stock: 600, monthlyConsumption: 300 }).level, 'watch');
  assert.equal(foodShortageWarning({ stock: 300, monthlyConsumption: 300 }).level, 'warning');
  assert.equal(foodShortageWarning({ stock: 100, monthlyConsumption: 300 }).level, 'critical');
  assert.equal(foodShortageWarning({ stock: 0, monthlyConsumption: 0 }).monthsRemaining, Infinity);
  assert.throws(() => foodShortageWarning({ stock: -1, monthlyConsumption: 1 }), RangeError);
});

test('marketRationCoverage reports coverage and unmet households', () => {
  const result = marketRationCoverage({
    markets: [{ id: 'm1', ration: 100 }, { id: 'm2', ration: 50 }],
    households: [
      { id: 'h1', demand: 80 },
      { id: 'h2', demand: 60 },
      { id: 'h3', demand: 40 }
    ]
  });
  assert.equal(result.supply, 150);
  assert.equal(result.demand, 180);
  assert.deepEqual(result.unmetHouseholds, ['h3']);
  assert.ok(result.coverageRate < 1);
});

test('marketRationCoverage validates duplicates and does not mutate input', () => {
  const markets = [{ id: 'm1', ration: 10 }];
  const households = [{ id: 'h1', demand: 5 }];
  const result = marketRationCoverage({ markets, households });
  assert.equal(result.coverageRate, 1);
  assert.deepEqual(markets, [{ id: 'm1', ration: 10 }]);
  assert.throws(
    () => marketRationCoverage({ markets: [{ id: 'm1', ration: 1 }, { id: 'm1', ration: 1 }], households: [] }),
    /duplicate market id/
  );
  assert.throws(
    () => marketRationCoverage({ markets: [], households: [{ id: 'h1', demand: -1 }] }),
    RangeError
  );
});
