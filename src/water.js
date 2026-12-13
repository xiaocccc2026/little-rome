'use strict';

const WATER_SOURCE_TYPES = Object.freeze(['reservoir', 'fountain']);
const DEFAULT_WATER_RANGE = Object.freeze({
  reservoir: 6,
  fountain: 3
});
const AQUEDUCT_IMPACT_LEVELS = Object.freeze(['none', 'low', 'medium', 'high', 'critical']);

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

function validateWaterSources(sources) {
  if (!Array.isArray(sources)) {
    throw new TypeError('sources must be an array');
  }
  const seenIds = new Set();
  for (const source of sources) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw new TypeError('Each water source must be an object');
    }
    assertString(source.id, 'source.id');
    if (seenIds.has(source.id)) {
      throw new RangeError(`Duplicate source id: ${source.id}`);
    }
    seenIds.add(source.id);
    if (!WATER_SOURCE_TYPES.includes(source.type)) {
      throw new RangeError(`Invalid source type: ${source.type}. Must be one of: ${WATER_SOURCE_TYPES.join(', ')}`);
    }
    assertNonNegativeInteger(source.x, 'source.x');
    assertNonNegativeInteger(source.y, 'source.y');
    if (source.range !== undefined) {
      assertPositiveInteger(source.range, 'source.range');
    }
    if (source.capacity !== undefined) {
      assertFiniteNonNegative(source.capacity, 'source.capacity');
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

function validateAqueducts(aqueducts) {
  if (!Array.isArray(aqueducts)) {
    throw new TypeError('aqueducts must be an array');
  }
  const seenIds = new Set();
  for (const aqueduct of aqueducts) {
    if (!aqueduct || typeof aqueduct !== 'object' || Array.isArray(aqueduct)) {
      throw new TypeError('Each aqueduct must be an object');
    }
    assertString(aqueduct.id, 'aqueduct.id');
    if (seenIds.has(aqueduct.id)) {
      throw new RangeError(`Duplicate aqueduct id: ${aqueduct.id}`);
    }
    seenIds.add(aqueduct.id);
    assertNonNegativeInteger(aqueduct.x, 'aqueduct.x');
    assertNonNegativeInteger(aqueduct.y, 'aqueduct.y');
    if (aqueduct.capacity !== undefined) {
      assertFiniteNonNegative(aqueduct.capacity, 'aqueduct.capacity');
    }
    if (aqueduct.connectedSourceId !== undefined) {
      assertString(aqueduct.connectedSourceId, 'aqueduct.connectedSourceId');
    }
  }
}

function getEffectiveRange(source) {
  return source.range ?? DEFAULT_WATER_RANGE[source.type];
}

function manhattanDistance(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

function isHouseCoveredBySource(house, source) {
  const range = getEffectiveRange(source);
  return manhattanDistance(house.x, house.y, source.x, source.y) <= range;
}

function getCoveredSourcesForHouse(house, sources) {
  return sources.filter(source => isHouseCoveredBySource(house, source));
}

function calculateWaterCoverage(housing, sources) {
  validateHousing(housing);
  validateWaterSources(sources);

  if (housing.length === 0) {
    return {
      coverageRate: 1,
      coveredHousing: [],
      totalHousing: 0
    };
  }

  const coveredHousing = housing.filter(house =>
    sources.some(source => isHouseCoveredBySource(house, source))
  );

  return {
    coverageRate: coveredHousing.length / housing.length,
    coveredHousing: coveredHousing.map(h => h.id),
    totalHousing: housing.length
  };
}

function getUnservedHousing(housing, sources) {
  validateHousing(housing);
  validateWaterSources(sources);

  return housing
    .filter(house => !sources.some(source => isHouseCoveredBySource(house, source)))
    .map(house => ({
      id: house.id,
      x: house.x,
      y: house.y,
      residents: house.residents ?? 0,
      nearestSourceDistance: sources.length > 0
        ? Math.min(...sources.map(s => manhattanDistance(house.x, house.y, s.x, s.y)))
        : null
    }));
}

function calculateSourceLoad(housing, sources) {
  validateHousing(housing);
  validateWaterSources(sources);

  return sources.map(source => {
    const covered = housing.filter(house => isHouseCoveredBySource(house, source));
    const totalResidents = covered.reduce((sum, house) => sum + (house.residents ?? 0), 0);
    const capacity = source.capacity ?? Infinity;
    return {
      sourceId: source.id,
      type: source.type,
      x: source.x,
      y: source.y,
      coveredHousingCount: covered.length,
      totalResidents,
      capacity,
      loadRatio: capacity === Infinity ? 0 : totalResidents / capacity,
      isOverloaded: totalResidents > capacity
    };
  });
}

function gradeAqueductFailureImpact(aqueducts, housing, sources) {
  validateAqueducts(aqueducts);
  validateHousing(housing);
  validateWaterSources(sources);

  if (aqueducts.length === 0) {
    return {
      impactLevel: 'none',
      affectedHousing: [],
      affectedResidents: 0,
      failedAqueducts: []
    };
  }

  // Build map of source to connected aqueducts
  const sourceToAqueducts = new Map();
  for (const aqueduct of aqueducts) {
    if (aqueduct.connectedSourceId) {
      if (!sourceToAqueducts.has(aqueduct.connectedSourceId)) {
        sourceToAqueducts.set(aqueduct.connectedSourceId, []);
      }
      sourceToAqueducts.get(aqueduct.connectedSourceId).push(aqueduct);
    }
  }

  // Find which aqueducts are critical (sole connection for a source)
  const criticalAqueducts = [];
  for (const [sourceId, connectedAqueducts] of sourceToAqueducts) {
    if (connectedAqueducts.length === 1) {
      criticalAqueducts.push(connectedAqueducts[0]);
    }
  }

  // Calculate impact of each aqueduct failure
  const impacts = aqueducts.map(aqueduct => {
    // Simulate this aqueduct failing
    const remainingAqueducts = aqueducts.filter(a => a.id !== aqueduct.id);
    const remainingSourceToAqueducts = new Map();
    for (const a of remainingAqueducts) {
      if (a.connectedSourceId) {
        if (!remainingSourceToAqueducts.has(a.connectedSourceId)) {
          remainingSourceToAqueducts.set(a.connectedSourceId, []);
        }
        remainingSourceToAqueducts.get(a.connectedSourceId).push(a);
      }
    }

    // Find sources that lose all aqueduct connections
    const lostSources = [];
    for (const [sourceId, connectedAqueducts] of sourceToAqueducts) {
      const remaining = remainingSourceToAqueducts.get(sourceId) ?? [];
      if (remaining.length === 0) {
        const source = sources.find(s => s.id === sourceId);
        if (source) lostSources.push(source);
      }
    }

    // Calculate affected housing
    let affectedHousing = [];
    let affectedResidents = 0;
    for (const lostSource of lostSources) {
      const newlyUncovered = housing.filter(house =>
        isHouseCoveredBySource(house, lostSource) &&
        !sources.some(s => s.id !== lostSource.id && isHouseCoveredBySource(house, s))
      );
      affectedHousing = affectedHousing.concat(newlyUncovered);
      affectedResidents += newlyUncovered.reduce((sum, h) => sum + (h.residents ?? 0), 0);
    }

    // Remove duplicates
    const uniqueAffected = affectedHousing.filter((h, i, arr) => arr.findIndex(x => x.id === h.id) === i);

    return {
      aqueductId: aqueduct.id,
      lostSources: lostSources.map(s => s.id),
      affectedHousing: uniqueAffected.map(h => h.id),
      affectedResidents
    };
  });

  // Determine overall impact level
  const totalAffectedResidents = impacts.reduce((sum, i) => sum + i.affectedResidents, 0);
  const totalResidents = housing.reduce((sum, h) => sum + (h.residents ?? 0), 0);
  const impactRatio = totalResidents > 0 ? totalAffectedResidents / totalResidents : 0;

  let impactLevel = 'none';
  if (impactRatio >= 0.75) impactLevel = 'critical';
  else if (impactRatio >= 0.5) impactLevel = 'high';
  else if (impactRatio >= 0.25) impactLevel = 'medium';
  else if (impactRatio > 0) impactLevel = 'low';

  return {
    impactLevel,
    affectedHousing: impacts.flatMap(i => i.affectedHousing).filter((id, i, arr) => arr.indexOf(id) === i),
    affectedResidents: totalAffectedResidents,
    failedAqueducts: impacts.filter(i => i.affectedResidents > 0).map(i => i.aqueductId),
    details: impacts
  };
}

function validateWaterInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Water input must be an object');
  }
  if (input.housing !== undefined) validateHousing(input.housing);
  if (input.sources !== undefined) validateWaterSources(input.sources);
  if (input.aqueducts !== undefined) validateAqueducts(input.aqueducts);
}

function analyzeWaterSystem(input) {
  validateWaterInput(input);

  const housing = input.housing ?? [];
  const sources = input.sources ?? [];
  const aqueducts = input.aqueducts ?? [];

  const coverage = calculateWaterCoverage(housing, sources);
  const unserved = getUnservedHousing(housing, sources);
  const sourceLoads = calculateSourceLoad(housing, sources);
  const aqueductImpact = gradeAqueductFailureImpact(aqueducts, housing, sources);

  return {
    coverage,
    unservedHousing: unserved,
    sourceLoads,
    aqueductFailureImpact: aqueductImpact
  };
}

module.exports = {
  WATER_SOURCE_TYPES,
  DEFAULT_WATER_RANGE,
  AQUEDUCT_IMPACT_LEVELS,
  calculateWaterCoverage,
  getUnservedHousing,
  calculateSourceLoad,
  gradeAqueductFailureImpact,
  analyzeWaterSystem
};