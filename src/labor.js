'use strict';

const DEFAULT_PRIORITIES = Object.freeze([
  'water',
  'food',
  'public',
  'military',
  'entertainment'
]);

function validateInput(totalLabor, buildings, priorities) {
  if (!Number.isFinite(totalLabor) || totalLabor < 0) {
    throw new RangeError('totalLabor must be a non-negative finite number');
  }

  if (!Array.isArray(buildings)) {
    throw new TypeError('buildings must be an array');
  }

  const seenIds = new Set();
  for (const building of buildings) {
    if (!building || typeof building !== 'object' || Array.isArray(building)) {
      throw new TypeError('Each building must be an object');
    }
    if (typeof building.id !== 'string' || building.id === '') {
      throw new TypeError('Each building must have a non-empty string id');
    }
    if (seenIds.has(building.id)) {
      throw new RangeError(`Duplicate building id: ${building.id}`);
    }
    seenIds.add(building.id);

    if (!Number.isFinite(building.demand) || building.demand < 0) {
      throw new RangeError(`Building ${building.id} demand must be a non-negative finite number`);
    }
    if (typeof building.priority !== 'string' || building.priority === '') {
      throw new TypeError(`Building ${building.id} must have a priority string`);
    }
  }

  if (priorities !== undefined) {
    if (!Array.isArray(priorities)) {
      throw new TypeError('priorities must be an array');
    }
    const seenPriorities = new Set();
    for (const p of priorities) {
      if (typeof p !== 'string' || p === '') {
        throw new TypeError('Each priority must be a non-empty string');
      }
      if (seenPriorities.has(p)) {
        throw new RangeError(`Duplicate priority: ${p}`);
      }
      seenPriorities.add(p);
    }
  }
}

function getPriorityOrder(priorities) {
  return priorities && priorities.length > 0 ? priorities : DEFAULT_PRIORITIES;
}

function getPriorityIndex(priority, priorityOrder) {
  const index = priorityOrder.indexOf(priority);
  return index >= 0 ? index : priorityOrder.length;
}

function sortBuildingsByPriority(buildings, priorityOrder) {
  return [...buildings].sort((a, b) => {
    const aIndex = getPriorityIndex(a.priority, priorityOrder);
    const bIndex = getPriorityIndex(b.priority, priorityOrder);
    if (aIndex !== bIndex) return aIndex - bIndex;
    return buildings.indexOf(a) - buildings.indexOf(b);
  });
}

function allocateLabor(totalLabor, buildings, priorities) {
  validateInput(totalLabor, buildings, priorities);

  const priorityOrder = getPriorityOrder(priorities);
  const sortedBuildings = sortBuildingsByPriority(buildings, priorityOrder);

  let remainingLabor = totalLabor;
  const results = [];

  for (const building of sortedBuildings) {
    const demand = building.demand;
    let allocated = 0;

    if (demand > 0 && remainingLabor > 0) {
      allocated = Math.min(demand, remainingLabor);
      remainingLabor -= allocated;
    }

    const efficiency = demand === 0 ? 1 : Math.min(1, allocated / demand);
    const idle = allocated === 0 && demand > 0;

    results.push({
      id: building.id,
      demand,
      allocated,
      efficiency,
      idle,
      priority: building.priority
    });
  }

  return {
    allocations: results,
    remainingLabor
  };
}

module.exports = {
  DEFAULT_PRIORITIES,
  allocateLabor
};