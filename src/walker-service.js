'use strict';

const DEFAULT_RANGE = 6;
const DEFAULT_DECAY_PER_TILE = 0.1;

function assertPositiveFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
}

function assertNumberInRange(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a finite number between ${min} and ${max}`);
  }
}

function assertNonNegativeInteger(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function assertNonEmptyString(value, name) {
  if (typeof value !== 'string' || value === '') {
    throw new TypeError(`${name} must be a non-empty string`);
  }
}

function assertArray(value, name) {
  if (!Array.isArray(value)) {
    throw new TypeError(`${name} must be an array`);
  }
}

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`Each ${name} must be an object`);
  }
}

function validateBuildings(buildings) {
  assertArray(buildings, 'buildings');

  const seenIds = new Set();
  for (let i = 0; i < buildings.length; i++) {
    const building = buildings[i];
    assertObject(building, 'building');
    assertNonEmptyString(building.id, `buildings[${i}].id`);
    if (seenIds.has(building.id)) {
      throw new RangeError(`Duplicate building id: ${building.id}`);
    }
    seenIds.add(building.id);
    assertNonNegativeInteger(building.x, `buildings[${i}].x`);
    assertNonNegativeInteger(building.y, `buildings[${i}].y`);
  }
}

function validateWalkers(walkers) {
  assertArray(walkers, 'walkers');

  const seenIds = new Set();
  for (let i = 0; i < walkers.length; i++) {
    const walker = walkers[i];
    assertObject(walker, 'walker');
    assertNonEmptyString(walker.id, `walkers[${i}].id`);
    if (seenIds.has(walker.id)) {
      throw new RangeError(`Duplicate walker id: ${walker.id}`);
    }
    seenIds.add(walker.id);
    assertNonNegativeInteger(walker.x, `walkers[${i}].x`);
    assertNonNegativeInteger(walker.y, `walkers[${i}].y`);
    assertNonEmptyString(walker.service, `walkers[${i}].service`);
  }
}

function validateOptions(options) {
  if (options !== undefined && (options === null || typeof options !== 'object' || Array.isArray(options))) {
    throw new TypeError('options must be an object');
  }

  const opts = options || {};

  if (opts.range !== undefined) {
    assertPositiveFiniteNumber(opts.range, 'options.range');
  }

  if (opts.decayPerTile !== undefined) {
    assertNumberInRange(opts.decayPerTile, 'options.decayPerTile', 0, 1);
  }

  return {
    range: opts.range ?? DEFAULT_RANGE,
    decayPerTile: opts.decayPerTile ?? DEFAULT_DECAY_PER_TILE
  };
}

function manhattanDistance(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

function getAllServices(walkers) {
  const services = new Set();
  for (const walker of walkers) {
    services.add(walker.service);
  }
  return Array.from(services).sort();
}

function analyzeWalkerService(buildings, walkers, options = {}) {
  // Validate inputs
  validateBuildings(buildings);
  validateWalkers(walkers);
  const { range, decayPerTile } = validateOptions(options);

  // Get all unique services in dictionary order
  const allServices = getAllServices(walkers);

  // If no walkers, return empty services for each building
  if (allServices.length === 0) {
    const buildingResults = buildings.map(building => ({
      id: building.id,
      services: {}
    }));
    return {
      buildings: buildingResults,
      summary: {
        buildingCount: buildings.length,
        walkerCount: 0,
        services: {}
      }
    };
  }

  // Group walkers by service
  const walkersByService = new Map();
  for (const walker of walkers) {
    if (!walkersByService.has(walker.service)) {
      walkersByService.set(walker.service, []);
    }
    walkersByService.get(walker.service).push(walker);
  }

  // For each building, calculate coverage for each service
  const buildingResults = [];
  const serviceStats = new Map();

  // Initialize service stats
  for (const service of allServices) {
    serviceStats.set(service, {
      coveredCount: 0,
      totalStrength: 0,
      buildingCount: 0
    });
  }

  for (const building of buildings) {
    const services = {};

    for (const service of allServices) {
      const serviceWalkers = walkersByService.get(service) || [];
      let bestWalker = null;
      let bestDistance = Infinity;

      // Find nearest walker for this service
      for (const walker of serviceWalkers) {
        const distance = manhattanDistance(building.x, building.y, walker.x, walker.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestWalker = walker;
        }
        // If same distance, keep the first one (input order)
      }

      let covered = false;
      let strength = 0;
      let distance = null;
      let walkerId = null;

      if (bestWalker !== null && bestDistance <= range) {
        covered = true;
        strength = Math.max(0, 1 - bestDistance * decayPerTile);
        distance = bestDistance;
        walkerId = bestWalker.id;
      }

      services[service] = {
        covered,
        strength,
        distance,
        walkerId
      };

      // Update service stats
      const stats = serviceStats.get(service);
      stats.buildingCount++;
      if (covered) {
        stats.coveredCount++;
        stats.totalStrength += strength;
      }
    }

    buildingResults.push({
      id: building.id,
      services
    });
  }

  // Build summary
  const summary = {
    buildingCount: buildings.length,
    walkerCount: walkers.length,
    services: {}
  };

  for (const service of allServices) {
    const stats = serviceStats.get(service);
    const coverageRate = stats.buildingCount === 0 ? 1 : stats.coveredCount / stats.buildingCount;
    const averageStrength = stats.coveredCount === 0 ? 0 : stats.totalStrength / stats.coveredCount;

    summary.services[service] = {
      coveredCount: stats.coveredCount,
      coverageRate,
      averageStrength
    };
  }

  return {
    buildings: buildingResults,
    summary
  };
}

module.exports = {
  analyzeWalkerService,
  DEFAULT_RANGE,
  DEFAULT_DECAY_PER_TILE
};