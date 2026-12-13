'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_SAFETY_PRIORITIES,
  calculateSafetyCoverage
} = require('../src/safety');

function makeInput(overrides = {}) {
  return {
    firePatrolmen: 10,
    securityPatrolmen: 10,
    buildings: [
      { id: 'forum', fireDemand: 4, securityDemand: 3, priority: 'high' },
      { id: 'insula', fireDemand: 6, securityDemand: 7, priority: 'low' }
    ],
    ...overrides
  };
}

test('default safety priorities protect high-priority buildings first', () => {
  assert.deepEqual(DEFAULT_SAFETY_PRIORITIES, ['high', 'medium', 'low']);
  const result = calculateSafetyCoverage(makeInput({
    firePatrolmen: 4,
    securityPatrolmen: 3
  }));

  assert.equal(result.fire.allocations.find(({ id }) => id === 'forum').allocated, 4);
  assert.equal(result.fire.allocations.find(({ id }) => id === 'insula').allocated, 0);
  assert.equal(result.security.allocations.find(({ id }) => id === 'forum').allocated, 3);
  assert.equal(result.security.allocations.find(({ id }) => id === 'insula').allocated, 0);
});

test('fire and security coverage rates reflect fully staffed buildings independently', () => {
  const result = calculateSafetyCoverage(makeInput({
    firePatrolmen: 7,
    securityPatrolmen: 3
  }));

  assert.equal(result.fire.coverageRate, 0.5);
  assert.equal(result.fire.coveredBuildings, 1);
  assert.equal(result.security.coverageRate, 0.5);
  assert.equal(result.security.coveredBuildings, 1);
});

test('uncovered buildings receive risk levels based on the number of missing services', () => {
  const result = calculateSafetyCoverage(makeInput({
    firePatrolmen: 4,
    securityPatrolmen: 10
  }));

  assert.deepEqual(result.buildings, [
    {
      id: 'forum',
      fireCovered: true,
      securityCovered: true,
      uncoveredServices: [],
      riskLevel: 'low'
    },
    {
      id: 'insula',
      fireCovered: false,
      securityCovered: true,
      uncoveredServices: ['fire'],
      riskLevel: 'medium'
    }
  ]);
});

test('buildings uncovered by both services receive high risk', () => {
  const result = calculateSafetyCoverage(makeInput({
    firePatrolmen: 0,
    securityPatrolmen: 0
  }));

  assert.ok(result.buildings.every(({ riskLevel }) => riskLevel === 'high'));
  assert.deepEqual(result.buildings[0].uncoveredServices, ['fire', 'security']);
});

test('zero demand buildings count as covered without consuming patrolmen', () => {
  const result = calculateSafetyCoverage(makeInput({
    firePatrolmen: 0,
    securityPatrolmen: 0,
    buildings: [
      { id: 'empty', fireDemand: 0, securityDemand: 0, priority: 'low' }
    ]
  }));

  assert.equal(result.fire.coverageRate, 1);
  assert.equal(result.security.coverageRate, 1);
  assert.equal(result.buildings[0].riskLevel, 'low');
});

test('invalid negative and non-finite patrol counts or demands are rejected', () => {
  for (const invalid of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => calculateSafetyCoverage(makeInput({ firePatrolmen: invalid })),
      /firePatrolmen must be a non-negative finite number/);
    assert.throws(() => calculateSafetyCoverage(makeInput({
      buildings: [{ id: 'forum', fireDemand: invalid, securityDemand: 0, priority: 'high' }]
    })), /fireDemand must be a non-negative finite number/);
  }
});

test('duplicate building IDs are rejected', () => {
  assert.throws(() => calculateSafetyCoverage(makeInput({
    buildings: [
      { id: 'forum', fireDemand: 1, securityDemand: 1, priority: 'high' },
      { id: 'forum', fireDemand: 2, securityDemand: 2, priority: 'low' }
    ]
  })), /Duplicate building id: forum/);
});

test('invalid priority lists are rejected', () => {
  assert.throws(() => calculateSafetyCoverage(makeInput({ priorities: null })),
    /priorities must be an array/);
  assert.throws(() => calculateSafetyCoverage(makeInput({
    priorities: ['high', 'high']
  })), /Duplicate priority: high/);
});

test('calculation does not mutate buildings or priorities', () => {
  const input = makeInput({
    priorities: ['low', 'high'],
    buildings: [
      { id: 'forum', fireDemand: 4, securityDemand: 3, priority: 'high' },
      { id: 'insula', fireDemand: 6, securityDemand: 7, priority: 'low' }
    ]
  });
  const before = structuredClone(input);

  calculateSafetyCoverage(input);

  assert.deepEqual(input, before);
});

test('empty cities report full coverage with zero covered buildings', () => {
  const result = calculateSafetyCoverage(makeInput({ buildings: [] }));

  assert.equal(result.fire.coverageRate, 1);
  assert.equal(result.security.coverageRate, 1);
  assert.equal(result.fire.totalBuildings, 0);
  assert.deepEqual(result.buildings, []);
});
