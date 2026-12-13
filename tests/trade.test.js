'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { settleMonth } = require('../src/economy');
const {
  calculateRouteOpeningCost,
  calculateTradeAmount,
  calculateTradeValue,
  calculateMonthlyTradeNet
} = require('../src/trade');

test('route opening cost combines base and distance costs', () => {
  assert.equal(calculateRouteOpeningCost({
    distance: 12,
    baseCost: 50,
    costPerTile: 3
  }), 86);
});

test('route opening cost rejects negative and non-finite inputs', () => {
  assert.throws(() => calculateRouteOpeningCost({
    distance: -1, baseCost: 0, costPerTile: 1
  }), /distance/);
  assert.throws(() => calculateRouteOpeningCost({
    distance: 1, baseCost: Infinity, costPerTile: 1
  }), /baseCost/);
  assert.throws(() => calculateRouteOpeningCost({
    distance: 1, baseCost: 0, costPerTile: NaN
  }), /costPerTile/);
});

test('trade amount is limited by the route quota', () => {
  assert.equal(calculateTradeAmount(15, 8), 8);
  assert.equal(calculateTradeAmount(4, 8), 4);
  assert.equal(calculateTradeAmount(5, 0), 0);
});

test('trade value multiplies the fulfilled amount by its unit price', () => {
  assert.equal(calculateTradeValue(7, 2.5), 17.5);
});

test('monthly trade calculates quota-limited import and export values', () => {
  const trade = calculateMonthlyTradeNet([
    {
      id: 'grain-import',
      direction: 'import',
      requestedAmount: 10,
      quota: 6,
      unitPrice: 2
    },
    {
      id: 'pottery-export',
      direction: 'export',
      requestedAmount: 3,
      quota: 5,
      unitPrice: 8
    }
  ]);

  assert.deepEqual(trade, {
    imports: [12],
    exports: [24],
    tradeBalance: 12,
    routes: [
      {
        id: 'grain-import',
        direction: 'import',
        amount: 6,
        unitPrice: 2,
        value: 12
      },
      {
        id: 'pottery-export',
        direction: 'export',
        amount: 3,
        unitPrice: 8,
        value: 24
      }
    ]
  });
});

test('monthly trade accepts no routes and returns zero net', () => {
  assert.deepEqual(calculateMonthlyTradeNet([]), {
    imports: [],
    exports: [],
    tradeBalance: 0,
    routes: []
  });
});

test('monthly trade output can be passed directly to economy settlement', () => {
  const trade = calculateMonthlyTradeNet([{
    id: 'wine-export',
    direction: 'export',
    requestedAmount: 2,
    quota: 2,
    unitPrice: 5
  }]);
  const result = settleMonth({ balance: 10, taxRate: 0, trade });

  assert.equal(result.tradeBalance, 10);
  assert.equal(result.balance, 20);
});

test('monthly trade rejects duplicate route identifiers', () => {
  const route = {
    id: 'same-route',
    direction: 'import',
    requestedAmount: 1,
    quota: 1,
    unitPrice: 1
  };
  assert.throws(() => calculateMonthlyTradeNet([route, { ...route }]), /Duplicate/);
});

test('monthly trade rejects invalid quantities, prices, and directions', () => {
  const route = {
    id: 'valid-id',
    direction: 'import',
    requestedAmount: 1,
    quota: 1,
    unitPrice: 1
  };
  assert.throws(() => calculateMonthlyTradeNet([
    { ...route, requestedAmount: -1 }
  ]), /requestedAmount/);
  assert.throws(() => calculateMonthlyTradeNet([
    { ...route, unitPrice: NaN }
  ]), /unitPrice/);
  assert.throws(() => calculateMonthlyTradeNet([
    { ...route, direction: 'local' }
  ]), /direction/);
});

test('trade calculations do not mutate their inputs', () => {
  const routes = [{
    id: 'grain',
    direction: 'import',
    requestedAmount: 9,
    quota: 4,
    unitPrice: 2
  }];
  const original = structuredClone(routes);

  calculateMonthlyTradeNet(routes);

  assert.deepEqual(routes, original);
});
