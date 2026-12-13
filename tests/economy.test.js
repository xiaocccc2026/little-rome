'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { settleMonth } = require('../src/economy');

test('monthly settlement applies residential tax, trade and public maintenance', () => {
  const result = settleMonth({
    balance: 100,
    taxRate: 10,
    residences: [
      { level: 2, population: 10 },
      { level: 3, population: 4 }
    ],
    trade: { imports: [5, 2], exports: [10] },
    maintenance: {
      roadCount: 2,
      publicBuildings: [{ monthlyMaintenance: 1.5 }],
      waterSupply: 0.3
    }
  });

  assert.deepEqual(result, {
    taxRevenue: 3.2,
    imports: 7,
    exports: 10,
    tradeBalance: 3,
    maintenance: 2,
    netIncome: 4.2,
    balance: 104.2,
    deficitMonths: 0
  });
});

test('zero population produces no tax income', () => {
  const result = settleMonth({
    balance: 10,
    taxRate: 25,
    residences: [{ level: 5, population: 0 }]
  });

  assert.equal(result.taxRevenue, 0);
  assert.equal(result.balance, 10);
});

test('a month ending in deficit increments the consecutive deficit count', () => {
  const result = settleMonth({
    balance: 2,
    deficitMonths: 3,
    taxRate: 0,
    maintenance: { waterSupply: 5 }
  });

  assert.equal(result.balance, -3);
  assert.equal(result.deficitMonths, 4);
});

test('a month ending at or above zero resets deficit tracking', () => {
  const result = settleMonth({
    balance: 2,
    deficitMonths: 3,
    taxRate: 0,
    maintenance: { waterSupply: 2 }
  });

  assert.equal(result.balance, 0);
  assert.equal(result.deficitMonths, 0);
});

test('tax rate accepts both boundaries', () => {
  const zeroTax = settleMonth({
    balance: 0,
    taxRate: 0,
    residences: [{ level: 1, population: 20 }]
  });
  const maximumTax = settleMonth({
    balance: 0,
    taxRate: 25,
    residences: [{ level: 1, population: 20 }]
  });

  assert.equal(zeroTax.taxRevenue, 0);
  assert.equal(maximumTax.taxRevenue, 5);
});

test('trade balance is the sum of exports minus imports', () => {
  const result = settleMonth({
    balance: 50,
    taxRate: 0,
    trade: { imports: [2, 3], exports: [4, 8] }
  });

  assert.equal(result.tradeBalance, 7);
  assert.equal(result.balance, 57);
});

test('residential property costs do not enter the city maintenance budget', () => {
  const result = settleMonth({
    balance: 20,
    taxRate: 0,
    residences: [{
      level: 1,
      population: 0,
      monthlyMaintenance: 100,
      constructionCost: 500
    }]
  });

  assert.equal(result.maintenance, 0);
  assert.equal(result.balance, 20);
});

test('settlement does not mutate its input', () => {
  const input = {
    balance: 100,
    deficitMonths: 1,
    taxRate: 5,
    residences: [{ level: 2, population: 10 }],
    trade: { imports: [3], exports: [4] },
    maintenance: {
      roadCount: 1,
      publicBuildings: [{ monthlyMaintenance: 2 }],
      waterSupply: 1
    }
  };
  const original = structuredClone(input);

  settleMonth(input);

  assert.deepEqual(input, original);
});

test('invalid populations, tax rates, and non-finite values are rejected', () => {
  assert.throws(() => settleMonth({
    balance: 10, taxRate: 5, residences: [{ level: 1, population: -1 }]
  }), /population/);
  for (const taxRate of [-1, 25.1, NaN, Infinity]) {
    assert.throws(() => settleMonth({ balance: 0, taxRate }), /taxRate/);
  }
  assert.throws(() => settleMonth({ balance: Infinity, taxRate: 0 }), /balance/);
  assert.throws(() => settleMonth({
    balance: 0, taxRate: 0, trade: { imports: [NaN] }
  }), /finite/);
});
