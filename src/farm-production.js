'use strict';

// 農場生產模組：作物、工人、肥沃度、離穀倉距離損耗
// 純函式，不 mutate 輸入，回傳凍結物件

const CROP_BASE_YIELD = Object.freeze({
  wheat: 12,
  vegetables: 10,
  olives: 8,
  grapes: 9,
  fruit: 11,
  pigs: 7
});

function assertNonNegativeFinite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertPositiveFinite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
}

function assertFiniteBetween(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a finite number between ${min} and ${max}`);
  }
}

function validateFarm(farm, index, seenIds) {
  if (!farm || typeof farm !== 'object' || Array.isArray(farm)) {
    throw new TypeError(`farm[${index}] must be an object`);
  }
  if (typeof farm.id !== 'string' || farm.id === '') {
    throw new TypeError(`farm[${index}].id must be a non-empty string`);
  }
  if (seenIds.has(farm.id)) {
    throw new RangeError(`duplicate farm id: ${farm.id}`);
  }
  seenIds.add(farm.id);

  if (!Object.prototype.hasOwnProperty.call(CROP_BASE_YIELD, farm.crop)) {
    throw new RangeError(`farm[${index}].crop must be one of: ${Object.keys(CROP_BASE_YIELD).join(', ')}`);
  }

  if (!Number.isInteger(farm.workers) || farm.workers < 0) {
    throw new RangeError(`farm[${index}].workers must be a non-negative integer`);
  }

  if (!Number.isInteger(farm.maxWorkers) || farm.maxWorkers <= 0) {
    throw new RangeError(`farm[${index}].maxWorkers must be a positive integer`);
  }

  assertFiniteBetween(farm.fertility, `farm[${index}].fertility`, 0, 1);
  assertNonNegativeFinite(farm.distanceToGranary, `farm[${index}].distanceToGranary`);
}

function validateOptions(options) {
  if (options.seasonMultiplier !== undefined) {
    assertNonNegativeFinite(options.seasonMultiplier, 'options.seasonMultiplier');
  }
  if (options.spoilagePerTile !== undefined) {
    assertFiniteBetween(options.spoilagePerTile, 'options.spoilagePerTile', 0, 1);
  }
}

function analyzeFarmProduction(farms, options = {}) {
  // 驗證輸入
  if (!Array.isArray(farms)) {
    throw new TypeError('farms must be an array');
  }
  if (options !== null && typeof options !== 'object') {
    throw new TypeError('options must be an object');
  }

  const seenIds = new Set();
  for (let i = 0; i < farms.length; i++) {
    validateFarm(farms[i], i, seenIds);
  }
  validateOptions(options);

  const seasonMultiplier = options.seasonMultiplier ?? 1;
  const spoilagePerTile = options.spoilagePerTile ?? 0.01;

  const results = [];
  const byCropMap = new Map();

  for (const farm of farms) {
    const baseYield = CROP_BASE_YIELD[farm.crop];
    const effectiveWorkers = Math.min(farm.workers, farm.maxWorkers);
    const staffingRate = effectiveWorkers / farm.maxWorkers;

    let status;
    if (farm.workers === 0) {
      status = 'idle';
    } else if (staffingRate < 1) {
      status = 'understaffed';
    } else {
      status = 'full';
    }

    const grossYield = baseYield * effectiveWorkers * farm.fertility * seasonMultiplier;
    const spoilageFactor = Math.max(0, 1 - farm.distanceToGranary * spoilagePerTile);
    const deliveredYield = grossYield * spoilageFactor;
    const spoilage = grossYield - deliveredYield;

    const farmResult = Object.freeze({
      id: farm.id,
      crop: farm.crop,
      effectiveWorkers,
      staffingRate,
      status,
      grossYield,
      deliveredYield,
      spoilage
    });
    results.push(farmResult);

    // 彙總 byCrop
    if (!byCropMap.has(farm.crop)) {
      byCropMap.set(farm.crop, { deliveredYield: 0, farmCount: 0 });
    }
    const cropData = byCropMap.get(farm.crop);
    cropData.deliveredYield += deliveredYield;
    cropData.farmCount += 1;
  }

  // 計算 summary
  const totalGrossYield = results.reduce((sum, f) => sum + f.grossYield, 0);
  const totalDeliveredYield = results.reduce((sum, f) => sum + f.deliveredYield, 0);
  const totalSpoilage = results.reduce((sum, f) => sum + f.spoilage, 0);
  const idleCount = results.filter(f => f.status === 'idle').length;

  // byCrop 排序：deliveredYield 由大到小，同量依 crop 字典序
  const byCrop = Array.from(byCropMap.entries())
    .map(([crop, data]) => ({
      crop,
      deliveredYield: data.deliveredYield,
      farmCount: data.farmCount
    }))
    .sort((a, b) => {
      if (b.deliveredYield !== a.deliveredYield) {
        return b.deliveredYield - a.deliveredYield;
      }
      return a.crop.localeCompare(b.crop);
    });

  // bestFarmId：deliveredYield 最大者，同值依輸入順序；無農場或 totalDeliveredYield 為 0 時 null
  let bestFarmId = null;
  if (results.length > 0 && totalDeliveredYield > 0) {
    let maxDelivered = -1;
    for (const farm of results) {
      if (farm.deliveredYield > maxDelivered) {
        maxDelivered = farm.deliveredYield;
        bestFarmId = farm.id;
      }
    }
  }

  const summary = Object.freeze({
    farmCount: results.length,
    totalGrossYield,
    totalDeliveredYield,
    totalSpoilage,
    byCrop,
    bestFarmId,
    idleCount
  });

  return Object.freeze({
    farms: Object.freeze(results),
    summary
  });
}

module.exports = {
  CROP_BASE_YIELD,
  analyzeFarmProduction
};