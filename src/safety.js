'use strict';

const { allocateLabor } = require('./labor');

const SAFETY_SERVICES = Object.freeze(['fire', 'security']);
const DEFAULT_SAFETY_PRIORITIES = Object.freeze(['high', 'medium', 'low']);

function assertSafetyInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('A safety input object is required');
  }
  if (!Array.isArray(input.buildings)) {
    throw new TypeError('buildings must be an array');
  }

  const seenIds = new Set();
  for (const building of input.buildings) {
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
    for (const service of SAFETY_SERVICES) {
      const demand = building[`${service}Demand`];
      if (typeof demand !== 'number' || !Number.isFinite(demand) || demand < 0) {
        throw new RangeError(
          `Building ${building.id} ${service}Demand must be a non-negative finite number`
        );
      }
    }
  }

  for (const service of SAFETY_SERVICES) {
    const patrolmen = input[`${service}Patrolmen`];
    if (typeof patrolmen !== 'number' || !Number.isFinite(patrolmen) || patrolmen < 0) {
      throw new RangeError(`${service}Patrolmen must be a non-negative finite number`);
    }
  }
}

function allocateService(buildings, service, patrolmen, priorities) {
  return allocateLabor(
    patrolmen,
    buildings.map((building) => ({
      id: building.id,
      demand: building[`${service}Demand`],
      priority: building.priority
    })),
    priorities
  );
}

function getServiceCoverage(allocations, totalBuildings) {
  const coveredBuildings = allocations.filter((allocation) =>
    allocation.efficiency === 1
  ).length;
  return {
    coverageRate: totalBuildings === 0 ? 1 : coveredBuildings / totalBuildings,
    coveredBuildings,
    totalBuildings,
    allocations
  };
}

function calculateSafetyCoverage(input) {
  assertSafetyInput(input);

  const priorities = input.priorities === undefined
    ? DEFAULT_SAFETY_PRIORITIES
    : input.priorities;
  const fire = allocateService(
    input.buildings,
    'fire',
    input.firePatrolmen,
    priorities
  );
  const security = allocateService(
    input.buildings,
    'security',
    input.securityPatrolmen,
    priorities
  );
  const fireById = new Map(fire.allocations.map((allocation) => [allocation.id, allocation]));
  const securityById = new Map(
    security.allocations.map((allocation) => [allocation.id, allocation])
  );
  const buildings = input.buildings.map((building) => {
    const fireCovered = fireById.get(building.id).efficiency === 1;
    const securityCovered = securityById.get(building.id).efficiency === 1;
    const uncoveredServices = [];
    if (!fireCovered) uncoveredServices.push('fire');
    if (!securityCovered) uncoveredServices.push('security');
    return {
      id: building.id,
      fireCovered,
      securityCovered,
      uncoveredServices,
      riskLevel: uncoveredServices.length === 2
        ? 'high'
        : uncoveredServices.length === 1
          ? 'medium'
          : 'low'
    };
  });

  return {
    fire: getServiceCoverage(fire.allocations, input.buildings.length),
    security: getServiceCoverage(security.allocations, input.buildings.length),
    buildings
  };
}

module.exports = {
  SAFETY_SERVICES,
  DEFAULT_SAFETY_PRIORITIES,
  calculateSafetyCoverage
};
