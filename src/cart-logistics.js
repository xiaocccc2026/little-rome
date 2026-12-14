'use strict';

const CART_NODE_TYPES = Object.freeze([
  'dock',
  'granary',
  'warehouse',
  'farm',
  'workshop',
  'market'
]);

const CART_NODE_TYPE_SET = new Set(CART_NODE_TYPES);

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

function assertNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${name} must be a non-empty string`);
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

function assertOptions(options) {
  assertObject(options, 'options');
  const cartCapacity = options.cartCapacity === undefined ? 100 : options.cartCapacity;
  const speed = options.speed === undefined ? 20 : options.speed;

  for (const [value, name] of [[cartCapacity, 'cartCapacity'], [speed, 'speed']]) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new RangeError(`${name} must be a positive finite number`);
    }
  }

  return { cartCapacity, speed };
}

function assertRoute(route, index, routeIds) {
  const name = `routes[${index}]`;
  assertObject(route, name);
  assertNonEmptyString(route.id, `${name}.id`);
  if (routeIds.has(route.id)) {
    throw new RangeError(`Duplicate cart route: ${route.id}`);
  }
  routeIds.add(route.id);

  for (const field of ['fromType', 'toType']) {
    if (!CART_NODE_TYPE_SET.has(route[field])) {
      throw new TypeError(`${name}.${field} must be a supported cart node type`);
    }
  }
  if (route.fromType === 'dock' && route.toType === 'dock') {
    throw new RangeError(`${name} cannot connect two docks`);
  }

  assertNonEmptyString(route.good, `${name}.good`);
  assertFiniteNonNegative(route.quantity, `${name}.quantity`);
  assertFiniteNonNegative(route.distance, `${name}.distance`);
}

function assertFiniteResult(value, name) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be finite`);
  }
  return value;
}

function analyzeCartLogistics(routes, options = {}) {
  if (!Array.isArray(routes)) {
    throw new TypeError('routes must be an array');
  }
  const { cartCapacity, speed } = assertOptions(options);
  const routeIds = new Set();
  for (let index = 0; index < routes.length; index += 1) {
    assertRoute(routes[index], index, routeIds);
  }

  let totalQuantity = 0;
  let totalTrips = 0;
  let totalCartMonths = 0;
  let bottleneckRouteId = null;
  let bottleneckCartMonths = 0;
  const goods = new Map();
  const analyzedRoutes = routes.map((route) => {
    const kind = route.fromType === 'dock'
      ? 'import'
      : route.toType === 'dock'
        ? 'export'
        : 'internal';
    const trips = route.quantity === 0 ? 0 : Math.ceil(route.quantity / cartCapacity);
    const lastTripLoad = route.quantity === 0
      ? 0
      : route.quantity - (trips - 1) * cartCapacity;
    const roundTripMonths = assertFiniteResult(
      (2 * route.distance) / speed,
      `${route.id} roundTripMonths`
    );
    const cartMonths = assertFiniteResult(
      trips * roundTripMonths,
      `${route.id} cartMonths`
    );
    const cartsNeeded = trips === 0 ? 0 : Math.max(1, Math.ceil(cartMonths));

    totalQuantity = assertFiniteResult(totalQuantity + route.quantity, 'totalQuantity');
    totalTrips = assertFiniteResult(totalTrips + trips, 'totalTrips');
    totalCartMonths = assertFiniteResult(totalCartMonths + cartMonths, 'totalCartMonths');
    if (cartMonths > bottleneckCartMonths) {
      bottleneckCartMonths = cartMonths;
      bottleneckRouteId = route.id;
    }

    const aggregate = goods.get(route.good) || { quantity: 0, trips: 0 };
    aggregate.quantity = assertFiniteResult(
      aggregate.quantity + route.quantity,
      `${route.good} quantity`
    );
    aggregate.trips = assertFiniteResult(aggregate.trips + trips, `${route.good} trips`);
    goods.set(route.good, aggregate);

    return {
      id: route.id,
      fromType: route.fromType,
      toType: route.toType,
      good: route.good,
      quantity: route.quantity,
      distance: route.distance,
      kind,
      transshipment: route.fromType === 'dock' || route.toType === 'dock',
      storageAtDock: 0,
      trips,
      lastTripLoad,
      roundTripMonths,
      cartMonths,
      cartsNeeded
    };
  });

  const byGood = [...goods.entries()]
    .map(([good, aggregate]) => ({ good, ...aggregate }))
    .sort((a, b) => b.quantity - a.quantity || (a.good < b.good ? -1 : a.good > b.good ? 1 : 0));

  return {
    routes: analyzedRoutes,
    summary: {
      routeCount: routes.length,
      totalQuantity,
      totalTrips,
      totalCartMonths,
      byGood,
      bottleneckRouteId: totalCartMonths === 0 ? null : bottleneckRouteId
    }
  };
}

module.exports = { CART_NODE_TYPES, analyzeCartLogistics };
