'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  HEALTH_SERVICES,
  DEFAULT_HEALTH_RANGES,
  EPIDEMIC_RISK_LEVELS,
  calculateHealthCoverage,
  getUncoveredHousing,
  gradeEpidemicRisk,
  analyzeHealthSystem
} = require('../src/health');

function makeInput(overrides = {}) {
  return {
    housing: [
      { id: 'h1', x: 0, y: 0, residents: 10 },
      { id: 'h2', x: 4, y: 0, residents: 20 },
      { id: 'h3', x: 10, y: 0, residents: 30 },
      { id: 'h4', x: 20, y: 0, residents: 40 }
    ],
    facilities: [
      { id: 'clinic', type: 'clinic', x: 0, y: 0 },
      { id: 'bath', type: 'bath', x: 4, y: 0 }
    ],
    ...overrides
  };
}

test('exports health services, default ranges, and epidemic risk levels', () => {
  assert.deepEqual(HEALTH_SERVICES, ['doctor', 'bathhouse']);
  assert.deepEqual(DEFAULT_HEALTH_RANGES, { doctor: 4, bathhouse: 3 });
  assert.deepEqual(EPIDEMIC_RISK_LEVELS, ['none', 'low', 'medium', 'high', 'critical']);
});

test('calculates doctor and bathhouse coverage independently using facility ranges', () => {
  const result = calculateHealthCoverage(
    makeInput().housing,
    makeInput().facilities
  );

  assert.equal(result.doctor.coverageRate, 0.5);
  assert.deepEqual(result.doctor.coveredHousing, ['h1', 'h2']);
  assert.equal(result.bathhouse.coverageRate, 0.25);
  assert.deepEqual(result.bathhouse.coveredHousing, ['h2']);
});

test('accepts custom coverage ranges and identifies uncovered housing', () => {
  const result = getUncoveredHousing(
    [{ id: 'h1', x: 5, y: 0 }, { id: 'h2', x: 6, y: 0 }],
    [{ id: 'c1', type: 'doctor', x: 0, y: 0, coverageRange: 5 }]
  );

  assert.deepEqual(result.map(({ id, doctorCovered, bathhouseCovered, riskLevel }) => ({
    id, doctorCovered, bathhouseCovered, riskLevel
  })), [
    { id: 'h1', doctorCovered: true, bathhouseCovered: false, riskLevel: 'medium' },
    { id: 'h2', doctorCovered: false, bathhouseCovered: false, riskLevel: 'high' }
  ]);
});

test('grades epidemic risk from none through critical by the share of at-risk housing', () => {
  const facilities = [
    { id: 'clinic', type: 'clinic', x: 0, y: 0, coverageRange: 10 },
    { id: 'bath', type: 'bath', x: 0, y: 0, coverageRange: 10 }
  ];
  const housing = Array.from({ length: 4 }, (_, index) => ({
    id: `h${index}`,
    x: index * 10,
    y: 0,
    residents: 10
  }));
  assert.equal(gradeEpidemicRisk(housing, facilities).riskLevel, 'high');
  assert.equal(gradeEpidemicRisk(housing.slice(0, 3), facilities).riskLevel, 'medium');
  assert.equal(gradeEpidemicRisk(housing.slice(0, 1), facilities).riskLevel, 'none');
  assert.equal(gradeEpidemicRisk([
    ...housing,
    { id: 'h4', x: 40, y: 0, residents: 10 }
  ], [
    { id: 'clinic', type: 'clinic', x: 0, y: 0, coverageRange: 30 },
    { id: 'bath', type: 'bath', x: 0, y: 0, coverageRange: 30 }
  ]).riskLevel, 'low');
});

test('empty housing has full coverage and no epidemic risk', () => {
  const result = analyzeHealthSystem({ housing: [], facilities: [] });

  assert.equal(result.coverage.doctor.coverageRate, 1);
  assert.equal(result.coverage.bathhouse.coverageRate, 1);
  assert.equal(result.epidemicRisk.riskLevel, 'none');
  assert.deepEqual(result.uncoveredHousing, []);
});

test('rejects negative and non-finite resident counts and facility ranges', () => {
  for (const invalid of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(
      () => analyzeHealthSystem(makeInput({
        housing: [{ id: 'h1', x: 0, y: 0, residents: invalid }]
      })),
      /housing\.residents must be a non-negative finite number/
    );
  }
  for (const invalid of [-1, NaN, Infinity]) {
    assert.throws(
      () => analyzeHealthSystem(makeInput({
        facilities: [{ id: 'c1', type: 'clinic', x: 0, y: 0, coverageRange: invalid }]
      })),
      /coverageRange must be a positive integer/
    );
  }
});

test('rejects repeated IDs, invalid coordinates, and unknown facility types', () => {
  assert.throws(
    () => analyzeHealthSystem(makeInput({
      facilities: [{ id: 'h1', type: 'clinic', x: 0, y: 0 }]
    })),
    /Duplicate id: h1/
  );
  assert.throws(
    () => analyzeHealthSystem(makeInput({
      housing: [{ id: 'h1', x: -1, y: 0 }]
    })),
    /housing\.x must be a non-negative integer/
  );
  assert.throws(
    () => analyzeHealthSystem(makeInput({
      facilities: [{ id: 'f1', type: 'hospital', x: 0, y: 0 }]
    })),
    /Invalid health facility type/
  );
});

test('analysis preserves its input and reports at-risk residents', () => {
  const input = makeInput();
  const before = structuredClone(input);

  const result = analyzeHealthSystem(input);

  assert.deepEqual(input, before);
  assert.equal(result.epidemicRisk.riskRate, 0.75);
  assert.equal(result.epidemicRisk.atRiskResidents, 80);
  assert.equal(result.epidemicRisk.totalResidents, 100);
});

test('rejects a non-object health system input', () => {
  assert.throws(() => analyzeHealthSystem(null), /Health input must be an object/);
});
