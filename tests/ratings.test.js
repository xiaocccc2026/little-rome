'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateRatings } = require('../src/ratings');

function makeInput(overrides = {}) {
  return {
    coverage: { temple: 1, theater: 1, school: 1 },
    averageHousingLevel: 20,
    unemploymentRate: 0,
    deficit: 0,
    peaceValue: 100,
    festivalCount: 0,
    sacrificeCount: 0,
    overdueTaxAmount: 0,
    ...overrides
  };
}

test('all four ratings and overall reach 100 when the city meets every threshold', () => {
  const result = calculateRatings(makeInput({
    festivalCount: 5,
    sacrificeCount: 2
  }));

  assert.deepEqual(
    [result.culture, result.prosperity, result.peace, result.favor, result.overall],
    [100, 100, 100, 100, 100]
  );
  assert.deepEqual(Object.keys(result.reasons), [
    'culture', 'prosperity', 'peace', 'favor'
  ]);
});

test('lower public-service coverage lowers culture and reports each service', () => {
  const result = calculateRatings(makeInput({
    coverage: { temple: 1, theater: 0.5, school: 0 }
  }));

  assert.equal(result.culture, 50);
  assert.deepEqual(result.reasons.culture, [
    'temple coverage: 100%',
    'theater coverage: 50%',
    'school coverage: 0%'
  ]);
});

test('higher unemployment lowers prosperity', () => {
  const employed = calculateRatings(makeInput({ unemploymentRate: 0 }));
  const unemployed = calculateRatings(makeInput({ unemploymentRate: 0.4 }));

  assert.equal(employed.prosperity - unemployed.prosperity, 20);
});

test('deficit lowers prosperity and is explained in the reasons', () => {
  const balanced = calculateRatings(makeInput());
  const inDeficit = calculateRatings(makeInput({ deficit: 300 }));

  assert.equal(balanced.prosperity - inDeficit.prosperity, 30);
  assert.match(inDeficit.reasons.prosperity[2], /30 points/);
});

test('peace input is capped at both ends of the 0-100 scale', () => {
  assert.equal(calculateRatings(makeInput({ peaceValue: 130 })).peace, 100);
  assert.equal(calculateRatings(makeInput({ peaceValue: -20 })).peace, 0);
});

test('festival, sacrifice, and overdue-tax adjustments affect favor', () => {
  const result = calculateRatings(makeInput({
    festivalCount: 1,
    sacrificeCount: 1,
    overdueTaxAmount: 200
  }));

  assert.equal(result.favor, 55);
  assert.equal(result.reasons.favor.length, 3);
});

test('coverage ratios reject values outside 0-1 and non-finite numbers', () => {
  for (const temple of [-0.1, 1.1, NaN, Infinity, -Infinity]) {
    assert.throws(
      () => calculateRatings(makeInput({
        coverage: { temple, theater: 1, school: 1 }
      })),
      /coverage\.temple/
    );
  }
});

test('calculation does not mutate its input', () => {
  const input = makeInput({
    coverage: { temple: 0.8, theater: 0.6, school: 0.4 },
    festivalCount: 2,
    sacrificeCount: 1,
    overdueTaxAmount: 50
  });
  const before = structuredClone(input);

  calculateRatings(input);

  assert.deepEqual(input, before);
});

test('every score is an integer from 0 to 100 and invalid rates are rejected', () => {
  const result = calculateRatings(makeInput({
    unemploymentRate: 1,
    deficit: 10000,
    overdueTaxAmount: 10000
  }));
  for (const score of [
    result.culture, result.prosperity, result.peace, result.favor, result.overall
  ]) {
    assert.ok(Number.isInteger(score) && score >= 0 && score <= 100);
  }
  assert.throws(
    () => calculateRatings(makeInput({ unemploymentRate: 1.1 })),
    /unemploymentRate/
  );
});
