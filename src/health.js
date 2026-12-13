'use strict';

const HEALTH_SERVICES = Object.freeze(['doctor', 'bathhouse']);
const DEFAULT_HEALTH_RANGES = Object.freeze({
  doctor: 4,
  bathhouse: 3
});
const EPIDEMIC_RISK_LEVELS = Object.freeze([
  'none',
  'low',
  'medium',
  'high',
  'critical'
]);
const FACILITY_SERVICES = Object.freeze({
  doctor: 'doctor',
  clinic: 'doctor',
  bathhouse: 'bathhouse',
  bath: 'bathhouse'
});

function assertString(value, name) {
  if (typeof value !== 'string' || value === '') {
    throw new TypeError(`${name} must be a non-empty string`);
  }
}

function assertFiniteNonNegative(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertCoordinate(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function validateHealthData(housing, facilities) {
  if (!Array.isArray(housing)) {
    throw new TypeError('housing must be an array');
  }
  if (!Array.isArray(facilities)) {
    throw new TypeError('facilities must be an array');
  }

  const seenIds = new Set();
  for (const [items, kind] of [[housing, 'housing'], [facilities, 'facility']]) {
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new TypeError(`Each ${kind} must be an object`);
      }
      assertString(item.id, `${kind}.id`);
      if (seenIds.has(item.id)) {
        throw new RangeError(`Duplicate id: ${item.id}`);
      }
      seenIds.add(item.id);
      assertCoordinate(item.x, `${kind}.x`);
      assertCoordinate(item.y, `${kind}.y`);

      if (kind === 'housing') {
        if (item.residents !== undefined) {
          assertFiniteNonNegative(item.residents, 'housing.residents');
        }
      } else {
        if (!Object.hasOwn(FACILITY_SERVICES, item.type)) {
          throw new RangeError(
            `Invalid health facility type: ${item.type}. Must be one of: ${Object.keys(FACILITY_SERVICES).join(', ')}`
          );
        }
        if (item.coverageRange !== undefined) {
          if (!Number.isInteger(item.coverageRange) || item.coverageRange <= 0) {
            throw new RangeError('facility.coverageRange must be a positive integer');
          }
        }
      }
    }
  }
}

function manhattanDistance(first, second) {
  return Math.abs(first.x - second.x) + Math.abs(first.y - second.y);
}

function getServiceCoverage(housing, facilities, service) {
  const coveredHousing = housing.filter((house) => facilities.some((facility) =>
    FACILITY_SERVICES[facility.type] === service &&
    manhattanDistance(house, facility) <=
      (facility.coverageRange ?? DEFAULT_HEALTH_RANGES[service])
  ));
  return {
    coverageRate: housing.length === 0 ? 1 : coveredHousing.length / housing.length,
    coveredHousing: coveredHousing.map(({ id }) => id),
    totalHousing: housing.length
  };
}

function getHousingCoverage(housing, facilities) {
  return housing.map((house) => {
    const coveredServices = HEALTH_SERVICES.filter((service) =>
      facilities.some((facility) =>
        FACILITY_SERVICES[facility.type] === service &&
        manhattanDistance(house, facility) <=
          (facility.coverageRange ?? DEFAULT_HEALTH_RANGES[service])
      )
    );
    const uncoveredServices = HEALTH_SERVICES.filter((service) =>
      !coveredServices.includes(service)
    );
    return {
      id: house.id,
      x: house.x,
      y: house.y,
      residents: house.residents ?? 0,
      doctorCovered: coveredServices.includes('doctor'),
      bathhouseCovered: coveredServices.includes('bathhouse'),
      uncoveredServices,
      riskLevel: uncoveredServices.length === 2
        ? 'high'
        : uncoveredServices.length === 1
          ? 'medium'
          : 'low'
    };
  });
}

function calculateHealthCoverage(housing, facilities) {
  validateHealthData(housing, facilities);
  return {
    doctor: getServiceCoverage(housing, facilities, 'doctor'),
    bathhouse: getServiceCoverage(housing, facilities, 'bathhouse')
  };
}

function getUncoveredHousing(housing, facilities) {
  validateHealthData(housing, facilities);
  return getHousingCoverage(housing, facilities)
    .filter(({ uncoveredServices }) => uncoveredServices.length > 0);
}

function gradeEpidemicRisk(housing, facilities) {
  validateHealthData(housing, facilities);
  const atRiskHousing = getHousingCoverage(housing, facilities)
    .filter(({ uncoveredServices }) => uncoveredServices.length > 0);
  const totalResidents = housing.reduce((total, house) => total + (house.residents ?? 0), 0);
  const atRiskResidents = atRiskHousing.reduce((total, house) => total + house.residents, 0);
  const riskRate = housing.length === 0 ? 0 : atRiskHousing.length / housing.length;

  let riskLevel = 'none';
  if (riskRate >= 0.75) riskLevel = 'critical';
  else if (riskRate >= 0.5) riskLevel = 'high';
  else if (riskRate >= 0.25) riskLevel = 'medium';
  else if (riskRate > 0) riskLevel = 'low';

  return {
    riskLevel,
    riskRate,
    atRiskHousing: atRiskHousing.map(({ id }) => id),
    atRiskResidents,
    totalResidents
  };
}

function analyzeHealthSystem(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Health input must be an object');
  }
  const housing = input.housing ?? [];
  const facilities = input.facilities ?? [];
  validateHealthData(housing, facilities);

  return {
    coverage: calculateHealthCoverage(housing, facilities),
    uncoveredHousing: getUncoveredHousing(housing, facilities),
    epidemicRisk: gradeEpidemicRisk(housing, facilities)
  };
}

module.exports = {
  HEALTH_SERVICES,
  DEFAULT_HEALTH_RANGES,
  EPIDEMIC_RISK_LEVELS,
  calculateHealthCoverage,
  getUncoveredHousing,
  gradeEpidemicRisk,
  analyzeHealthSystem
};
