'use strict';

const ENGINEER_COVERAGE_RANGE = 4;
const COLLAPSE_RISK_LEVELS = Object.freeze(['low', 'medium', 'high', 'critical']);

function assertEntity(entity, kind, seenIds) {
  if (!entity || typeof entity !== 'object' || Array.isArray(entity)) {
    throw new TypeError(`Each ${kind} must be an object`);
  }
  if (typeof entity.id !== 'string' || entity.id === '') {
    throw new TypeError(`Each ${kind} must have a non-empty string id`);
  }
  if (seenIds.has(entity.id)) {
    throw new RangeError(`Duplicate id: ${entity.id}`);
  }
  seenIds.add(entity.id);

  for (const coordinate of ['x', 'y']) {
    if (!Number.isInteger(entity[coordinate]) || entity[coordinate] < 0) {
      throw new RangeError(`${kind} ${coordinate} must be a non-negative integer`);
    }
  }
}

function validateInput(buildings, engineerPosts) {
  if (!Array.isArray(buildings)) {
    throw new TypeError('buildings must be an array');
  }
  if (!Array.isArray(engineerPosts)) {
    throw new TypeError('engineerPosts must be an array');
  }

  const seenIds = new Set();
  for (const building of buildings) {
    assertEntity(building, 'Building', seenIds);
    if (!Number.isFinite(building.condition) ||
        building.condition < 0 || building.condition > 100) {
      throw new RangeError(
        `Building ${building.id} condition must be a finite number between 0 and 100`
      );
    }
  }

  for (const post of engineerPosts) {
    assertEntity(post, 'Engineer post', seenIds);
    if (post.coverageRange !== undefined &&
        (!Number.isFinite(post.coverageRange) || post.coverageRange < 0)) {
      throw new RangeError(
        `Engineer post ${post.id} coverageRange must be a non-negative finite number`
      );
    }
  }
}

function isCovered(building, engineerPosts) {
  return engineerPosts.some((post) => {
    const range = post.coverageRange ?? ENGINEER_COVERAGE_RANGE;
    return Math.abs(building.x - post.x) + Math.abs(building.y - post.y) <= range;
  });
}

function getMaintenanceStatus(condition, engineerCovered) {
  if (condition < 25) return 'critical';
  if (condition < 50) return 'damaged';
  if (condition < 75) return 'worn';
  return engineerCovered ? 'maintained' : 'uncovered';
}

function getCollapseRisk(condition, engineerCovered) {
  let riskIndex = condition >= 75 ? 0
    : condition >= 50 ? 1
      : condition >= 25 ? 2
        : 3;
  if (!engineerCovered && riskIndex < COLLAPSE_RISK_LEVELS.length - 1) {
    riskIndex += 1;
  }
  return COLLAPSE_RISK_LEVELS[riskIndex];
}

function analyzeEngineering(buildings, engineerPosts) {
  validateInput(buildings, engineerPosts);

  const results = buildings.map((building) => {
    const engineerCovered = isCovered(building, engineerPosts);
    return {
      id: building.id,
      engineerCovered,
      maintenanceStatus: getMaintenanceStatus(building.condition, engineerCovered),
      collapseRisk: getCollapseRisk(building.condition, engineerCovered)
    };
  });
  const coveredBuildingIds = results
    .filter(({ engineerCovered }) => engineerCovered)
    .map(({ id }) => id);

  return {
    engineerCoverage: {
      coverageRate: buildings.length === 0 ? 1 : coveredBuildingIds.length / buildings.length,
      coveredBuildingIds,
      totalBuildings: buildings.length
    },
    buildings: results
  };
}

module.exports = {
  ENGINEER_COVERAGE_RANGE,
  COLLAPSE_RISK_LEVELS,
  analyzeEngineering
};
