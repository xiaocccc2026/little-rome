'use strict';

const DEFAULT_MARKET_RANGE = 4;
const RATION_SHORTAGE_LEVELS = Object.freeze(['none', 'watch', 'warning', 'critical']);

function assertFiniteNonNegative(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertCoordinate(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function validateItems(items, kind) {
  if (!Array.isArray(items)) throw new TypeError(`${kind} must be an array`);

  const label = kind === 'housing' ? 'housing' : 'market';
  const seenIds = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new TypeError(`Each ${label} must be an object`);
    }
    if (typeof item.id !== 'string' || item.id === '') {
      throw new TypeError(`${label}.id must be a non-empty string`);
    }
    if (seenIds.has(item.id)) {
      throw new RangeError(`Duplicate ${label} id: ${item.id}`);
    }
    seenIds.add(item.id);
    assertCoordinate(item.x, `${label}.x`);
    assertCoordinate(item.y, `${label}.y`);

    if (kind === 'housing') {
      if (item.residents !== undefined) {
        assertFiniteNonNegative(item.residents, 'housing.residents');
      }
      if (item.rationDemand !== undefined) {
        assertFiniteNonNegative(item.rationDemand, 'housing.rationDemand');
      }
    } else {
      assertFiniteNonNegative(item.ration, 'market.ration');
      if (item.coverageRange !== undefined) {
        assertFiniteNonNegative(item.coverageRange, 'market.coverageRange');
      }
    }
  }
}

function validateMarketInput(housing, markets) {
  validateItems(housing, 'housing');
  validateItems(markets, 'markets');
}

function getMarketRange(market) {
  return market.coverageRange ?? DEFAULT_MARKET_RANGE;
}

function getCoveredMarkets(house, markets) {
  return markets.filter((market) =>
    Math.abs(house.x - market.x) + Math.abs(house.y - market.y) <= getMarketRange(market)
  );
}

function calculateMarketCoverage(housing, markets) {
  validateMarketInput(housing, markets);
  const coveredHousing = housing.filter((house) => getCoveredMarkets(house, markets).length > 0);

  return {
    coverageRate: housing.length === 0 ? 1 : coveredHousing.length / housing.length,
    coveredHousing: coveredHousing.map(({ id }) => id),
    totalHousing: housing.length
  };
}

function getUncoveredHousing(housing, markets) {
  validateMarketInput(housing, markets);
  return housing
    .filter((house) => getCoveredMarkets(house, markets).length === 0)
    .map((house) => ({
      id: house.id,
      x: house.x,
      y: house.y,
      residents: house.residents ?? 0,
      nearestMarketDistance: markets.length > 0
        ? Math.min(...markets.map((market) =>
          Math.abs(house.x - market.x) + Math.abs(house.y - market.y)
        ))
        : null
    }));
}

function gradeRationShortage(shortage, demand) {
  assertFiniteNonNegative(shortage, 'shortage');
  assertFiniteNonNegative(demand, 'demand');
  if (shortage > demand) throw new RangeError('shortage must not exceed demand');
  if (shortage === 0 || demand === 0) return 'none';

  const shortageRate = shortage / demand;
  if (shortageRate <= 0.25) return 'watch';
  if (shortageRate <= 0.5) return 'warning';
  return 'critical';
}

function calculateMarketRations(housing, markets, { rationPerResident = 1 } = {}) {
  validateMarketInput(housing, markets);
  assertFiniteNonNegative(rationPerResident, 'rationPerResident');

  const homes = housing.map((house) => {
    const demand = house.rationDemand ?? (house.residents ?? 0) * rationPerResident;
    assertFiniteNonNegative(demand, 'housing demand');
    return {
      id: house.id,
      demand,
      rationed: 0,
      shortage: 0,
      marketIds: getCoveredMarkets(house, markets).map(({ id }) => id)
    };
  });
  const supply = markets.reduce((total, market) => total + market.ration, 0);
  const demand = homes.reduce((total, home) => total + home.demand, 0);
  assertFiniteNonNegative(supply, 'total market ration');
  assertFiniteNonNegative(demand, 'total housing demand');

  const rationRemainingByMarket = markets.map(({ ration }) => ration);
  for (const home of homes) {
    let remainingDemand = home.demand;
    for (const marketId of home.marketIds) {
      if (remainingDemand === 0) break;
      const marketIndex = markets.findIndex((market) => market.id === marketId);
      const allocated = Math.min(remainingDemand, rationRemainingByMarket[marketIndex]);
      home.rationed += allocated;
      remainingDemand -= allocated;
      rationRemainingByMarket[marketIndex] -= allocated;
    }
    home.shortage = remainingDemand;
  }

  const rationed = homes.reduce((total, home) => total + home.rationed, 0);
  const shortage = demand - rationed;
  assertFiniteNonNegative(rationed, 'total rationed');
  assertFiniteNonNegative(shortage, 'total shortage');

  return {
    supply,
    demand,
    rationed,
    shortage,
    rationCoverageRate: demand === 0 ? 1 : rationed / demand,
    shortageLevel: gradeRationShortage(shortage, demand),
    housing: homes
  };
}

module.exports = {
  DEFAULT_MARKET_RANGE,
  RATION_SHORTAGE_LEVELS,
  calculateMarketCoverage,
  getUncoveredHousing,
  gradeRationShortage,
  calculateMarketRations
};
