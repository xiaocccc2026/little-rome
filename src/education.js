'use strict';

const EDUCATION_TYPES = Object.freeze(['school', 'library', 'theater']);
const DEFAULT_EDUCATION_RANGE = Object.freeze({
  school: 4,
  library: 6,
  theater: 8
});
const DEFAULT_CULTURE_WEIGHTS = Object.freeze({
  school: 1,
  library: 2,
  theater: 3
});

function assertFiniteNonNegative(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertPositiveInteger(value, name) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
}

function assertNonNegativeInteger(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function assertString(value, name) {
  if (typeof value !== 'string' || value === '') {
    throw new TypeError(`${name} must be a non-empty string`);
  }
}

function validateEducationFacilities(facilities) {
  if (!Array.isArray(facilities)) {
    throw new TypeError('facilities must be an array');
  }
  const seenIds = new Set();
  for (const facility of facilities) {
    if (!facility || typeof facility !== 'object' || Array.isArray(facility)) {
      throw new TypeError('Each education facility must be an object');
    }
    assertString(facility.id, 'facility.id');
    if (seenIds.has(facility.id)) {
      throw new RangeError(`Duplicate facility id: ${facility.id}`);
    }
    seenIds.add(facility.id);
    if (!EDUCATION_TYPES.includes(facility.type)) {
      throw new RangeError(`Invalid facility type: ${facility.type}. Must be one of: ${EDUCATION_TYPES.join(', ')}`);
    }
    assertNonNegativeInteger(facility.x, 'facility.x');
    assertNonNegativeInteger(facility.y, 'facility.y');
    if (facility.range !== undefined) {
      assertPositiveInteger(facility.range, 'facility.range');
    }
    if (facility.capacity !== undefined) {
      assertFiniteNonNegative(facility.capacity, 'facility.capacity');
    }
  }
}

function validateHousing(housing) {
  if (!Array.isArray(housing)) {
    throw new TypeError('housing must be an array');
  }
  const seenIds = new Set();
  for (const house of housing) {
    if (!house || typeof house !== 'object' || Array.isArray(house)) {
      throw new TypeError('Each housing must be an object');
    }
    assertString(house.id, 'house.id');
    if (seenIds.has(house.id)) {
      throw new RangeError(`Duplicate housing id: ${house.id}`);
    }
    seenIds.add(house.id);
    assertNonNegativeInteger(house.x, 'house.x');
    assertNonNegativeInteger(house.y, 'house.y');
    if (house.residents !== undefined) {
      assertFiniteNonNegative(house.residents, 'house.residents');
    }
  }
}

function getEffectiveRange(facility) {
  return facility.range ?? DEFAULT_EDUCATION_RANGE[facility.type];
}

function manhattanDistance(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

function isHouseCoveredByFacility(house, facility) {
  const range = getEffectiveRange(facility);
  return manhattanDistance(house.x, house.y, facility.x, facility.y) <= range;
}

function getCoveredFacilitiesForHouse(house, facilities) {
  return facilities.filter(facility => isHouseCoveredByFacility(house, facility));
}

function calculateEducationCoverage(housing, facilities) {
  validateHousing(housing);
  validateEducationFacilities(facilities);

  if (housing.length === 0) {
    return {
      coverageRate: 1,
      coveredHousing: [],
      totalHousing: 0
    };
  }

  const coveredHousing = housing.filter(house =>
    facilities.some(facility => isHouseCoveredByFacility(house, facility))
  );

  return {
    coverageRate: coveredHousing.length / housing.length,
    coveredHousing: coveredHousing.map(h => h.id),
    totalHousing: housing.length
  };
}

function getUnservedHousing(housing, facilities) {
  validateHousing(housing);
  validateEducationFacilities(facilities);

  return housing
    .filter(house => !facilities.some(facility => isHouseCoveredByFacility(house, facility)))
    .map(house => ({
      id: house.id,
      x: house.x,
      y: house.y,
      residents: house.residents ?? 0,
      nearestFacilityDistance: facilities.length > 0
        ? Math.min(...facilities.map(f => manhattanDistance(house.x, house.y, f.x, f.y)))
        : null
    }));
}

function calculateFacilityLoad(housing, facilities) {
  validateHousing(housing);
  validateEducationFacilities(facilities);

  return facilities.map(facility => {
    const covered = housing.filter(house => isHouseCoveredByFacility(house, facility));
    const totalResidents = covered.reduce((sum, house) => sum + (house.residents ?? 0), 0);
    const capacity = facility.capacity ?? Infinity;
    return {
      facilityId: facility.id,
      type: facility.type,
      x: facility.x,
      y: facility.y,
      coveredHousingCount: covered.length,
      totalResidents,
      capacity,
      loadRatio: capacity === Infinity ? 0 : totalResidents / capacity,
      isOverloaded: totalResidents > capacity
    };
  });
}

function calculateCultureScore(housing, facilities, weights = DEFAULT_CULTURE_WEIGHTS) {
  validateHousing(housing);
  validateEducationFacilities(facilities);

  if (!weights || typeof weights !== 'object' || Array.isArray(weights)) {
    throw new TypeError('weights must be an object');
  }
  for (const type of EDUCATION_TYPES) {
    const weight = weights[type];
    if (weight === undefined) continue;
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError(`Weight for ${type} must be a non-negative finite number`);
    }
  }

  if (housing.length === 0) {
    return {
      score: 0,
      totalResidents: 0,
      breakdown: { school: 0, library: 0, theater: 0 }
    };
  }

  const totalResidents = housing.reduce((sum, house) => sum + (house.residents ?? 0), 0);
  if (totalResidents === 0) {
    return {
      score: 0,
      totalResidents: 0,
      breakdown: { school: 0, library: 0, theater: 0 }
    };
  }

  const breakdown = { school: 0, library: 0, theater: 0 };
  let weightedSum = 0;

  for (const house of housing) {
    const residents = house.residents ?? 0;
    if (residents === 0) continue;

    const coveredFacilities = getCoveredFacilitiesForHouse(house, facilities);
    for (const facility of coveredFacilities) {
      const weight = weights[facility.type] ?? DEFAULT_CULTURE_WEIGHTS[facility.type];
      breakdown[facility.type] += residents * weight;
      weightedSum += residents * weight;
    }
  }

  const maxPossibleWeight = Math.max(...Object.values(DEFAULT_CULTURE_WEIGHTS));
  const maxPossibleScore = totalResidents * maxPossibleWeight;
  const normalizedScore = maxPossibleScore > 0 ? weightedSum / maxPossibleScore : 0;

  return {
    score: Math.min(1, normalizedScore),
    totalResidents,
    breakdown
  };
}

function analyzeEducationSystem(housing, facilities, weights) {
  validateHousing(housing);
  validateEducationFacilities(facilities);
  if (weights !== undefined) {
    if (!weights || typeof weights !== 'object' || Array.isArray(weights)) {
      throw new TypeError('weights must be an object');
    }
    for (const type of EDUCATION_TYPES) {
      const weight = weights[type];
      if (weight === undefined) continue;
      if (!Number.isFinite(weight) || weight < 0) {
        throw new RangeError(`Weight for ${type} must be a non-negative finite number`);
      }
    }
  }

  const coverage = calculateEducationCoverage(housing, facilities);
  const unserved = getUnservedHousing(housing, facilities);
  const facilityLoads = calculateFacilityLoad(housing, facilities);
  const culture = calculateCultureScore(housing, facilities, weights);

  return {
    coverage,
    unservedHousing: unserved,
    facilityLoads,
    cultureScore: culture
  };
}

module.exports = {
  EDUCATION_TYPES,
  DEFAULT_EDUCATION_RANGE,
  DEFAULT_CULTURE_WEIGHTS,
  calculateEducationCoverage,
  getUnservedHousing,
  calculateFacilityLoad,
  calculateCultureScore,
  analyzeEducationSystem
};