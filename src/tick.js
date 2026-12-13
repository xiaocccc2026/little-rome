'use strict';

const { settleMonth } = require('./economy');
const { calculateMigration } = require('./migration');
const { calculateSafetyCoverage } = require('./safety');
const { calculateRatings } = require('./ratings');

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

function tick({
  population,
  economy,
  migration,
  safety,
  ratings
} = {}) {
  if (!Number.isSafeInteger(population) || population < 0) {
    throw new RangeError('population must be a non-negative safe integer');
  }
  assertObject(economy, 'economy');
  assertObject(migration, 'migration');
  assertObject(safety, 'safety');
  assertObject(ratings, 'ratings');

  const economyResult = settleMonth(economy);
  const migrationResult = calculateMigration(migration);
  const safetyResult = calculateSafetyCoverage(safety);
  const ratingsResult = calculateRatings(ratings);
  const nextPopulation = Math.max(0, population + migrationResult.migration);

  if (!Number.isSafeInteger(nextPopulation)) {
    throw new RangeError('population after migration must be a safe integer');
  }

  const coverage = {
    fire: safetyResult.fire.coverageRate,
    security: safetyResult.security.coverageRate,
    ...ratings.coverage
  };
  const reasons = [
    ...migrationResult.reasons,
    ...Object.values(ratingsResult.reasons).flat()
  ];

  return {
    summary: {
      population: nextPopulation,
      treasury: economyResult.balance,
      coverage,
      rating: ratingsResult.overall,
      reasons
    },
    economy: economyResult,
    migration: migrationResult,
    safety: safetyResult,
    ratings: ratingsResult
  };
}

module.exports = { tick };
