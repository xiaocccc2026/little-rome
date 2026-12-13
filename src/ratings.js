'use strict';

const COVERAGE_SERVICES = Object.freeze(['temple', 'theater', 'school']);

function assertRatingsInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('A ratings input object is required');
  }
  if (!input.coverage || typeof input.coverage !== 'object' ||
      Array.isArray(input.coverage)) {
    throw new TypeError('coverage must contain temple, theater, and school ratios');
  }
}

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`);
  }
}

function assertRatio(value, name) {
  assertFiniteNumber(value, name);
  if (value < 0 || value > 1) {
    throw new RangeError(`${name} must be between 0 and 1`);
  }
}

function assertNonNegativeCount(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`);
  }
}

function clampRating(value) {
  return Math.round(Math.max(0, Math.min(100, value)));
}

/**
 * Calculate city-advisor ratings from normalized coverage and city summary data.
 * Threshold assumptions: housing tops out at level 20; unemployment is a 0-1
 * fraction; each 100 denarii of deficit or unpaid tax costs 10 points; festivals
 * add 10 favor and sacrifices add 15, with favor starting at 50.
 */
function calculateRatings(input) {
  assertRatingsInput(input);

  for (const service of COVERAGE_SERVICES) {
    assertRatio(input.coverage[service], `coverage.${service}`);
  }
  if (typeof input.averageHousingLevel !== 'number' ||
      !Number.isFinite(input.averageHousingLevel) ||
      input.averageHousingLevel < 1 || input.averageHousingLevel > 20) {
    throw new RangeError('averageHousingLevel must be between 1 and 20');
  }
  assertRatio(input.unemploymentRate, 'unemploymentRate');
  assertFiniteNumber(input.deficit, 'deficit');
  if (input.deficit < 0) throw new RangeError('deficit must not be negative');
  assertFiniteNumber(input.peaceValue, 'peaceValue');
  assertNonNegativeCount(input.festivalCount, 'festivalCount');
  assertNonNegativeCount(input.sacrificeCount, 'sacrificeCount');
  assertFiniteNumber(input.overdueTaxAmount, 'overdueTaxAmount');
  if (input.overdueTaxAmount < 0) {
    throw new RangeError('overdueTaxAmount must not be negative');
  }

  const culture = clampRating(
    COVERAGE_SERVICES.reduce((total, service) => total + input.coverage[service], 0) /
      COVERAGE_SERVICES.length * 100
  );
  const housingContribution = input.averageHousingLevel / 20 * 50;
  const employmentContribution = (1 - input.unemploymentRate) * 50;
  const deficitPenalty = input.deficit / 100 * 10;
  const prosperity = clampRating(
    housingContribution + employmentContribution - deficitPenalty
  );
  const peace = clampRating(input.peaceValue);
  const favor = clampRating(
    50 + input.festivalCount * 10 + input.sacrificeCount * 15 -
      input.overdueTaxAmount / 100 * 10
  );
  const overall = clampRating((culture + prosperity + peace + favor) / 4);

  return {
    culture,
    prosperity,
    peace,
    favor,
    overall,
    reasons: {
      culture: COVERAGE_SERVICES.map((service) =>
        `${service} coverage: ${Math.round(input.coverage[service] * 100)}%`
      ),
      prosperity: [
        `Housing level contributes ${Math.round(housingContribution)} points`,
        `Employment contributes ${Math.round(employmentContribution)} points`,
        `Deficit reduces the rating by ${Math.round(deficitPenalty)} points`
      ],
      peace: [`Peace value: ${Math.round(input.peaceValue)} (capped to 0-100)`],
      favor: [
        `Festivals add ${input.festivalCount * 10} points`,
        `Sacrifices add ${input.sacrificeCount * 15} points`,
        `Overdue taxes reduce the rating by ${Math.round(input.overdueTaxAmount / 100 * 10)} points`
      ]
    }
  };
}

module.exports = { calculateRatings };
