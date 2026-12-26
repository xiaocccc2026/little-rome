// What the merchant ship deals in (#42): the good, whether the city
// sells or buys it, the price in denarii, the most one ship takes and
// how much the city asks for until the player changes it. Wheat goes by
// the sack of ten rations; everything else by the load. `keep` is what
// stays in the warehouse for the houses, also the player's to change (#53).
import { SHIP } from './balance.js';
const GOODS = {
  pottery: { way: 'sell', ...SHIP.pottery, amount: 25, on: true, step: 5, keep: 10 },
  oil: { way: 'sell', ...SHIP.oil, amount: 15, on: false, step: 5, keep: 5 },
  wine: { way: 'sell', ...SHIP.wine, amount: 15, on: false, step: 5, keep: 5 },
  wheat: { way: 'buy', ...SHIP.wheat, amount: 20, on: false, step: 10 },
  marble: { way: 'buy', ...SHIP.marble, amount: 5, on: false, step: 1 }
};

// The player's standing orders, and the month of the last ship that was
// paid, so no ship is ever paid twice.
const startingHarbour = () => ({
  orders: Object.fromEntries(Object.entries(GOODS).map(([good, { on, amount, keep }]) => [good, { on, amount, ...(keep === undefined ? {} : { keep }) }])),
  // Buy a full load of wheat by itself when the food runs low (#179).
  // Off until the player turns it on, on the trade sheet or by tapping
  // the warning over the map.
  autoWheat: false,
  paidMonth: -1,
  last: null
});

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

export {
  GOODS,
  startingHarbour,
  calculateRouteOpeningCost,
  calculateTradeAmount,
  calculateTradeValue,
  calculateMonthlyTradeNet
};
