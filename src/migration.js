'use strict';

const MAX_MIGRATION_CAP = 100;
const BASE_MIGRATION_RATE = 15;
const FOOD_TYPES = Object.freeze(['wheat', 'vegetables', 'fruit', 'olives', 'vines', 'meat']);

function assertFiniteNumber(value, name) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`);
  }
}

function assertNonNegativeInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`);
  }
}

function assertRatio(value, name) {
  assertFiniteNumber(value, name);
  if (value < 0 || value > 1) {
    throw new RangeError(`${name} must be between 0 and 1`);
  }
}

function validateMigrationInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('A migration input object is required');
  }

  assertNonNegativeInteger(input.vacantHousing, 'vacantHousing');
  assertRatio(input.unemploymentRate, 'unemploymentRate');
  assertRatio(input.taxRate, 'taxRate');
  
  if (!Number.isFinite(input.foodStock) || input.foodStock < 0) {
    throw new RangeError('foodStock must be a non-negative finite number');
  }
  
  if (!input.rating || typeof input.rating !== 'object' || Array.isArray(input.rating)) {
    throw new TypeError('rating must be an object');
  }
  assertRatio(input.rating.prosperity, 'rating.prosperity');
  assertRatio(input.rating.culture, 'rating.culture');
  assertRatio(input.rating.peace, 'rating.peace');
  assertRatio(input.rating.favor, 'rating.favor');

  // selfBuiltHousing is optional, defaults to 0
  if (input.selfBuiltHousing !== undefined) {
    assertNonNegativeInteger(input.selfBuiltHousing, 'selfBuiltHousing');
  }
}

function calculateFoodRatio(foodStock) {
  // Assume 100 food units per 100 population as baseline
  const baseline = 100;
  return Math.min(1, foodStock / baseline);
}

function calculateMigration(input) {
  validateMigrationInput(input);

  const selfBuiltHousing = input.selfBuiltHousing || 0;
  // Self-built housing doesn't count towards budget/attraction
  const effectiveVacant = Math.max(0, input.vacantHousing - selfBuiltHousing);

  // Base migration from vacant housing
  let migration = 0;
  const reasons = [];

  // Vacant housing attracts immigrants (positive)
  if (effectiveVacant > 0) {
    const housingAttraction = Math.floor(effectiveVacant * 0.1);
    migration += housingAttraction;
    reasons.push(`Vacant housing attracts ${housingAttraction} immigrants`);
  }

  // Unemployment drives people away (negative)
  if (input.unemploymentRate > 0.1) {
    const unemploymentPenalty = Math.floor(input.unemploymentRate * BASE_MIGRATION_RATE * 2);
    migration -= unemploymentPenalty;
    reasons.push(`High unemployment (${Math.round(input.unemploymentRate * 100)}%) drives away ${unemploymentPenalty} residents`);
  }

  // High tax rate drives people away
  if (input.taxRate > 0.15) {
    const taxPenalty = Math.floor((input.taxRate - 0.15) * BASE_MIGRATION_RATE * 3);
    migration -= taxPenalty;
    reasons.push(`High tax rate (${Math.round(input.taxRate * 100)}%) drives away ${taxPenalty} residents`);
  }

  // Food shortage drives people away
  const foodRatio = calculateFoodRatio(input.foodStock);
  if (foodRatio < 0.5) {
    const foodPenalty = Math.floor((0.5 - foodRatio) * BASE_MIGRATION_RATE * 4);
    migration -= foodPenalty;
    reasons.push(`Food shortage (${Math.round(foodRatio * 100)}% stocked) drives away ${foodPenalty} residents`);
  } else if (foodRatio >= 0.9) {
    const foodBonus = Math.floor((foodRatio - 0.9) * BASE_MIGRATION_RATE * 2);
    migration += foodBonus;
    reasons.push(`Ample food supply (${Math.round(foodRatio * 100)}% stocked) attracts ${foodBonus} immigrants`);
  }

  // Ratings influence migration
  const avgRating = (input.rating.prosperity + input.rating.culture + input.rating.peace + input.rating.favor) / 4;
  if (avgRating > 0.7) {
    const ratingBonus = Math.floor((avgRating - 0.7) * BASE_MIGRATION_RATE);
    migration += ratingBonus;
    reasons.push(`High city rating (${Math.round(avgRating * 100)}%) attracts ${ratingBonus} immigrants`);
  } else if (avgRating < 0.3) {
    const ratingPenalty = Math.floor((0.3 - avgRating) * BASE_MIGRATION_RATE * 2);
    migration -= ratingPenalty;
    reasons.push(`Low city rating (${Math.round(avgRating * 100)}%) drives away ${ratingPenalty} residents`);
  }

  // Cap migration
  if (migration > MAX_MIGRATION_CAP) {
    migration = MAX_MIGRATION_CAP;
    reasons.push(`Capped at maximum migration of ${MAX_MIGRATION_CAP}`);
  } else if (migration < -MAX_MIGRATION_CAP) {
    migration = -MAX_MIGRATION_CAP;
    reasons.push(`Capped at maximum out-migration of ${MAX_MIGRATION_CAP}`);
  }

  return {
    migration,
    reasons
  };
}

function chooseImmigrantHome(houses, pendingFor, isReachableHome) {
  if (!Array.isArray(houses)) {
    throw new TypeError('houses must be an array');
  }
  if (typeof pendingFor !== 'function') {
    throw new TypeError('pendingFor must be a function');
  }
  if (typeof isReachableHome !== 'function') {
    throw new TypeError('isReachableHome must be a function');
  }

  return houses
    .filter((house) => isReachableHome(house))
    .filter((house) => house.residents + pendingFor(house) < house.capacity)
    .sort((a, b) =>
      (a.residents + pendingFor(a)) / a.capacity -
      (b.residents + pendingFor(b)) / b.capacity)[0];
}

module.exports = {
  calculateMigration,
  chooseImmigrantHome,
  MAX_MIGRATION_CAP,
  BASE_MIGRATION_RATE
};