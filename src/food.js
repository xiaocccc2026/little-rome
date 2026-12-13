'use strict';

// 穀倉糧食月結：穀倉只放食物（貨品放倉庫，見 supply.js 分工）。
// 純函式，不 mutate 輸入。

function assertNonNegativeFinite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

// 月結：進貨 -> 腐損 -> 消耗。回傳月底存量、實際腐損/消耗、缺口與溢出（超容量放不下）。
function settleGranaryMonth({ stock, incoming = 0, consumption = 0, spoilageRate = 0, capacity } = {}) {
  assertNonNegativeFinite(stock, 'stock');
  assertNonNegativeFinite(incoming, 'incoming');
  assertNonNegativeFinite(consumption, 'consumption');
  assertNonNegativeFinite(spoilageRate, 'spoilageRate');
  if (spoilageRate > 1) throw new RangeError('spoilageRate must be between 0 and 1');
  if (capacity !== undefined) {
    assertNonNegativeFinite(capacity, 'capacity');
    if (capacity === 0) throw new RangeError('capacity must be positive');
  }

  const available = stock + incoming;
  const stored = capacity === undefined ? available : Math.min(available, capacity);
  const overflow = available - stored;
  const spoiled = Math.floor(stored * spoilageRate);
  const afterSpoilage = stored - spoiled;
  const consumed = Math.min(afterSpoilage, consumption);
  const shortage = consumption - consumed;

  return {
    stock: afterSpoilage - consumed,
    incoming,
    overflow,
    spoiled,
    consumed,
    shortage,
    fillRate: capacity === undefined ? null : (afterSpoilage - consumed) / capacity
  };
}

// 缺糧預警：以每月消耗估算還能撐幾個月，分級 none/watch/warning/critical。
function foodShortageWarning({ stock, monthlyConsumption } = {}) {
  assertNonNegativeFinite(stock, 'stock');
  assertNonNegativeFinite(monthlyConsumption, 'monthlyConsumption');
  if (monthlyConsumption === 0) {
    return { monthsRemaining: Infinity, level: 'none' };
  }
  const monthsRemaining = stock / monthlyConsumption;
  const level = monthsRemaining >= 3 ? 'none'
    : monthsRemaining >= 2 ? 'watch'
    : monthsRemaining >= 1 ? 'warning'
    : 'critical';
  return { monthsRemaining, level };
}

// 市場配給覆蓋：市場可配給量 vs 住宅需求，回覆蓋率與未滿足住宅清單（不 mutate）。
function marketRationCoverage({ markets, households } = {}) {
  if (!Array.isArray(markets)) throw new TypeError('markets must be an array');
  if (!Array.isArray(households)) throw new TypeError('households must be an array');

  const seenMarkets = new Set();
  let supply = 0;
  for (const market of markets) {
    assertObject(market, 'market');
    if (typeof market.id !== 'string' || market.id === '') {
      throw new TypeError('market.id must be a non-empty string');
    }
    if (seenMarkets.has(market.id)) throw new RangeError(`duplicate market id: ${market.id}`);
    seenMarkets.add(market.id);
    assertNonNegativeFinite(market.ration, 'market.ration');
    supply += market.ration;
  }

  const seenHouseholds = new Set();
  let demand = 0;
  const unmet = [];
  let remaining = supply;
  for (const household of households) {
    assertObject(household, 'household');
    if (typeof household.id !== 'string' || household.id === '') {
      throw new TypeError('household.id must be a non-empty string');
    }
    if (seenHouseholds.has(household.id)) {
      throw new RangeError(`duplicate household id: ${household.id}`);
    }
    seenHouseholds.add(household.id);
    assertNonNegativeFinite(household.demand, 'household.demand');
    demand += household.demand;
    if (remaining >= household.demand) {
      remaining -= household.demand;
    } else {
      unmet.push(household.id);
      remaining = 0;
    }
  }

  return {
    supply,
    demand,
    coverageRate: demand === 0 ? 1 : Math.min(1, supply / demand),
    unmetHouseholds: unmet
  };
}

module.exports = { settleGranaryMonth, foodShortageWarning, marketRationCoverage };
