'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ENGINEER_COVERAGE_RANGE,
  COLLAPSE_RISK_LEVELS,
  analyzeEngineering
} = require('../src/engineering');

test('engineer coverage uses the default and custom Manhattan ranges', () => {
  const result = analyzeEngineering([
    { id: 'forum', x: 4, y: 0, condition: 100 },
    { id: 'market', x: 7, y: 0, condition: 100 }
  ], [
    { id: 'post', x: 0, y: 0 },
    { id: 'custom-post', x: 10, y: 0, coverageRange: 3 }
  ]);

  assert.equal(ENGINEER_COVERAGE_RANGE, 4);
  assert.equal(result.engineerCoverage.coverageRate, 1);
  assert.deepEqual(result.engineerCoverage.coveredBuildingIds, ['forum', 'market']);
  assert.ok(result.buildings.every(({ engineerCovered }) => engineerCovered));
});

test('maintenance status distinguishes maintained, uncovered, worn, damaged, and critical buildings', () => {
  const result = analyzeEngineering([
    { id: 'maintained', x: 0, y: 0, condition: 100 },
    { id: 'uncovered', x: 10, y: 0, condition: 90 },
    { id: 'worn', x: 1, y: 0, condition: 74 },
    { id: 'damaged', x: 2, y: 0, condition: 49 },
    { id: 'critical', x: 3, y: 0, condition: 24 }
  ], [{ id: 'post', x: 0, y: 0 }]);

  assert.deepEqual(result.buildings.map(({ maintenanceStatus }) => maintenanceStatus), [
    'maintained',
    'uncovered',
    'worn',
    'damaged',
    'critical'
  ]);
});

test('collapse risk is graded by condition and increases without engineer coverage', () => {
  const result = analyzeEngineering([
    { id: 'low', x: 0, y: 0, condition: 100 },
    { id: 'medium', x: 1, y: 0, condition: 75 },
    { id: 'high', x: 2, y: 0, condition: 50 },
    { id: 'critical', x: 3, y: 0, condition: 25 },
    { id: 'uncovered', x: 10, y: 0, condition: 100 }
  ], [{ id: 'post', x: 0, y: 0 }]);

  assert.deepEqual(COLLAPSE_RISK_LEVELS, ['low', 'medium', 'high', 'critical']);
  assert.deepEqual(result.buildings.map(({ collapseRisk }) => collapseRisk), [
    'low',
    'low',
    'medium',
    'high',
    'medium'
  ]);
});

test('zero condition remains critical even when covered and empty input has full coverage', () => {
  const result = analyzeEngineering(
    [{ id: 'ruin', x: 0, y: 0, condition: 0 }],
    [{ id: 'post', x: 0, y: 0 }]
  );
  const empty = analyzeEngineering([], []);

  assert.equal(result.buildings[0].collapseRisk, 'critical');
  assert.equal(result.engineerCoverage.coverageRate, 1);
  assert.equal(empty.engineerCoverage.coverageRate, 1);
  assert.equal(empty.engineerCoverage.totalBuildings, 0);
});

test('negative, non-finite, and out-of-range values are rejected', () => {
  for (const condition of [-1, NaN, Infinity, -Infinity, 101]) {
    assert.throws(
      () => analyzeEngineering([{ id: 'bad-building', x: 0, y: 0, condition }], []),
      /condition must be a finite number between 0 and 100/
    );
  }
  for (const coverageRange of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(
      () => analyzeEngineering([], [{ id: 'bad-post', x: 0, y: 0, coverageRange }]),
      /coverageRange must be a non-negative finite number/
    );
  }
  assert.throws(
    () => analyzeEngineering([{ id: 'bad-coordinate', x: -1, y: 0, condition: 100 }], []),
    /Building x must be a non-negative integer/
  );
});

test('duplicate IDs across buildings and engineer posts are rejected', () => {
  assert.throws(
    () => analyzeEngineering(
      [{ id: 'same', x: 0, y: 0, condition: 100 }],
      [{ id: 'same', x: 1, y: 0 }]
    ),
    /Duplicate id: same/
  );
});

test('analysis does not mutate building or engineer post inputs', () => {
  const buildings = [{ id: 'forum', x: 1, y: 0, condition: 80 }];
  const engineerPosts = [{ id: 'post', x: 0, y: 0, coverageRange: 1 }];
  const before = structuredClone({ buildings, engineerPosts });

  analyzeEngineering(buildings, engineerPosts);

  assert.deepEqual({ buildings, engineerPosts }, before);
});

test('requires building and engineer post arrays', () => {
  assert.throws(() => analyzeEngineering(null, []), /buildings must be an array/);
  assert.throws(() => analyzeEngineering([], null), /engineerPosts must be an array/);
});
