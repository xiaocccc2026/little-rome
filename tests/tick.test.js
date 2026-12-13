'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { tick } = require('../src/tick');

function makeInput(overrides = {}) {
  return {
    population: 100,
    economy: {
      balance: 100,
      taxRate: 10,
      residences: [{ level: 2, population: 10 }],
      trade: { exports: [5] },
      maintenance: { roadCount: 2 }
    },
    migration: {
      vacantHousing: 20,
      unemploymentRate: 0.05,
      taxRate: 0.1,
      foodStock: 100,
      rating: { prosperity: 0.5, culture: 0.5, peace: 0.5, favor: 0.5 }
    },
    safety: {
      firePatrolmen: 4,
      securityPatrolmen: 4,
      buildings: [
        { id: 'forum', fireDemand: 4, securityDemand: 4, priority: 'high' },
        { id: 'insula', fireDemand: 2, securityDemand: 2, priority: 'low' }
      ]
    },
    ratings: {
      coverage: { temple: 1, theater: 0.5, school: 0.5 },
      averageHousingLevel: 10,
      unemploymentRate: 0.1,
      deficit: 0,
      peaceValue: 80,
      festivalCount: 1,
      sacrificeCount: 0,
      overdueTaxAmount: 0
    },
    ...overrides
  };
}

test('tick combines monthly treasury, migration, service coverage, and ratings', () => {
  const result = tick(makeInput());

  assert.equal(result.summary.population, 104);
  assert.equal(result.summary.treasury, 106.8);
  assert.deepEqual(result.summary.coverage, {
    fire: 0.5,
    security: 0.5,
    temple: 1,
    theater: 0.5,
    school: 0.5
  });
  assert.equal(result.summary.rating, result.ratings.overall);
});

test('tick exposes the component results from the existing modules', () => {
  const result = tick(makeInput());

  assert.equal(result.economy.balance, result.summary.treasury);
  assert.equal(result.migration.migration, 4);
  assert.equal(result.safety.fire.coverageRate, 0.5);
  assert.equal(result.ratings.overall, result.summary.rating);
});

test('summary includes migration and rating event reasons', () => {
  const result = tick(makeInput());

  assert.ok(result.summary.reasons.some(reason => reason.includes('Vacant housing')));
  assert.ok(result.summary.reasons.some(reason => reason.includes('coverage')));
  assert.ok(result.summary.reasons.some(reason => reason.includes('Festivals add')));
});

test('out-migration cannot reduce population below zero', () => {
  const input = makeInput({
    population: 3,
    migration: {
      vacantHousing: 0,
      unemploymentRate: 1,
      taxRate: 1,
      foodStock: 0,
      rating: { prosperity: 0, culture: 0, peace: 0, favor: 0 }
    }
  });

  assert.equal(tick(input).summary.population, 0);
});

test('tick does not mutate its input', () => {
  const input = makeInput();
  const before = structuredClone(input);

  tick(input);

  assert.deepEqual(input, before);
});

test('tick rejects missing or invalid top-level input', () => {
  assert.throws(() => tick(), /population/);
  assert.throws(() => tick(null), /population/);
  assert.throws(() => tick(makeInput({ population: -1 })), /population/);
  assert.throws(() => tick(makeInput({ population: 1.5 })), /population/);
});

test('tick rejects missing module inputs', () => {
  for (const moduleName of ['economy', 'migration', 'safety', 'ratings']) {
    const input = makeInput({ [moduleName]: undefined });
    assert.throws(() => tick(input), new RegExp(`${moduleName} must be an object`));
  }
});

test('tick propagates validation errors from component modules', () => {
  assert.throws(() => tick(makeInput({
    economy: { balance: 0, taxRate: 30 }
  })), /taxRate/);
  assert.throws(() => tick(makeInput({
    safety: { firePatrolmen: -1, securityPatrolmen: 0, buildings: [] }
  })), /firePatrolmen/);
  assert.throws(() => tick(makeInput({
    ratings: { ...makeInput().ratings, peaceValue: NaN }
  })), /peaceValue/);
});
