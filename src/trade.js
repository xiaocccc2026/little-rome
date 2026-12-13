'use strict';

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

function assertFiniteNonNegative(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  if (value < 0) {
    throw new RangeError(`${name} must be non-negative`);
  }
}

function calculateRouteOpeningCost({ distance, baseCost, costPerTile } = {}) {
  assertFiniteNonNegative(distance, 'distance');
  assertFiniteNonNegative(baseCost, 'baseCost');
  assertFiniteNonNegative(costPerTile, 'costPerTile');

  const cost = baseCost + distance * costPerTile;
  assertFiniteNonNegative(cost, 'route opening cost');
  return cost;
}

function calculateTradeAmount(requestedAmount, quota) {
  assertFiniteNonNegative(requestedAmount, 'requestedAmount');
  assertFiniteNonNegative(quota, 'quota');
  return Math.min(requestedAmount, quota);
}

function calculateTradeValue(amount, unitPrice) {
  assertFiniteNonNegative(amount, 'amount');
  assertFiniteNonNegative(unitPrice, 'unitPrice');

  const value = amount * unitPrice;
  assertFiniteNonNegative(value, 'trade value');
  return value;
}

function calculateMonthlyTradeNet(routes) {
  if (!Array.isArray(routes)) {
    throw new TypeError('routes must be an array');
  }

  const routeIds = new Set();
  const imports = [];
  const exports = [];
  const details = routes.map((route, index) => {
    assertObject(route, `routes[${index}]`);
    if (typeof route.id !== 'string' || route.id.trim() === '') {
      throw new TypeError(`routes[${index}].id must be a non-empty string`);
    }
    if (routeIds.has(route.id)) {
      throw new RangeError(`Duplicate trade route: ${route.id}`);
    }
    routeIds.add(route.id);

    if (route.direction !== 'import' && route.direction !== 'export') {
      throw new TypeError(`routes[${index}].direction must be import or export`);
    }

    const amount = calculateTradeAmount(route.requestedAmount, route.quota);
    const value = calculateTradeValue(amount, route.unitPrice);
    (route.direction === 'import' ? imports : exports).push(value);

    return {
      id: route.id,
      direction: route.direction,
      amount,
      unitPrice: route.unitPrice,
      value
    };
  });

  const importTotal = imports.reduce((total, value) => total + value, 0);
  const exportTotal = exports.reduce((total, value) => total + value, 0);
  assertFiniteNonNegative(importTotal, 'import total');
  assertFiniteNonNegative(exportTotal, 'export total');

  const tradeBalance = exportTotal - importTotal;
  if (!Number.isFinite(tradeBalance)) {
    throw new TypeError('trade balance must be a finite number');
  }

  return { imports, exports, tradeBalance, routes: details };
}

module.exports = {
  calculateRouteOpeningCost,
  calculateTradeAmount,
  calculateTradeValue,
  calculateMonthlyTradeNet
};
