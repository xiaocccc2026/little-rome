'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  WATER_SOURCE_TYPES,
  DEFAULT_WATER_RANGE,
  AQUEDUCT_IMPACT_LEVELS,
  calculateWaterCoverage,
  getUnservedHousing,
  calculateSourceLoad,
  gradeAqueductFailureImpact,
  analyzeWaterSystem
} = require('../src/water');

test('WATER_SOURCE_TYPES exports reservoir and fountain', () => {
  assert.deepEqual(WATER_SOURCE_TYPES, ['reservoir', 'fountain']);
});

test('DEFAULT_WATER_RANGE has correct default ranges', () => {
  assert.equal(DEFAULT_WATER_RANGE.reservoir, 6);
  assert.equal(DEFAULT_WATER_RANGE.fountain, 3);
});

test('AQUEDUCT_IMPACT_LEVELS has five levels', () => {
  assert.deepEqual(AQUEDUCT_IMPACT_LEVELS, ['none', 'low', 'medium', 'high', 'critical']);
});

test('calculateWaterCoverage - empty housing returns full coverage', () => {
  const result = calculateWaterCoverage([], [
    { id: 'r1', type: 'reservoir', x: 5, y: 5 }
  ]);
  assert.equal(result.coverageRate, 1);
  assert.equal(result.totalHousing, 0);
  assert.deepEqual(result.coveredHousing, []);
});

test('calculateWaterCoverage - reservoir covers housing within range', () => {
  const housing = [
    { id: 'h1', x: 5, y: 5, residents: 10 },
    { id: 'h2', x: 10, y: 5, residents: 20 },
    { id: 'h3', x: 15, y: 5, residents: 30 }
  ];
  const sources = [{ id: 'r1', type: 'reservoir', x: 5, y: 5 }];
  const result = calculateWaterCoverage(housing, sources);
  assert.equal(result.totalHousing, 3);
  assert.equal(result.coverageRate, 2 / 3);
  assert.deepEqual(result.coveredHousing, ['h1', 'h2']);
});

test('calculateWaterCoverage - fountain covers smaller range', () => {
  // Fountain default range is 3. h1 at distance 0, h2 at distance 4 (not covered)
  const housing = [
    { id: 'h1', x: 5, y: 5, residents: 10 },
    { id: 'h2', x: 9, y: 5, residents: 20 }
  ];
  const sources = [{ id: 'f1', type: 'fountain', x: 5, y: 5 }];
  const result = calculateWaterCoverage(housing, sources);
  assert.equal(result.coverageRate, 1 / 2);
  assert.deepEqual(result.coveredHousing, ['h1']);
});

test('calculateWaterCoverage - custom range overrides default', () => {
  const housing = [{ id: 'h1', x: 10, y: 10, residents: 10 }];
  const sources = [{ id: 'r1', type: 'reservoir', x: 5, y: 5, range: 10 }];
  const result = calculateWaterCoverage(housing, sources);
  assert.equal(result.coverageRate, 1);
});

test('calculateWaterCoverage - multiple sources cover housing', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 10, y: 10, residents: 20 },
    { id: 'h3', x: 5, y: 5, residents: 30 }
  ];
  const sources = [
    { id: 'r1', type: 'reservoir', x: 0, y: 0 },
    { id: 'r2', type: 'reservoir', x: 10, y: 10 }
  ];
  const result = calculateWaterCoverage(housing, sources);
  // Reservoir range is 6. h1 covered by r1 (dist 0), h2 covered by r2 (dist 0).
  // h3 at (5,5): dist to r1 = 10, dist to r2 = 10. Not covered by either.
  assert.equal(result.coverageRate, 2 / 3);
  assert.deepEqual(result.coveredHousing.sort(), ['h1', 'h2'].sort());
});

test('calculateWaterCoverage - throws on negative coordinates', () => {
  assert.throws(
    () => calculateWaterCoverage([{ id: 'h1', x: -1, y: 0 }], []),
    /non-negative integer/
  );
});

test('calculateWaterCoverage - throws on duplicate housing id', () => {
  assert.throws(
    () => calculateWaterCoverage([
      { id: 'h1', x: 0, y: 0 },
      { id: 'h1', x: 1, y: 1 }
    ], []),
    /Duplicate housing id/
  );
});

test('calculateWaterCoverage - throws on invalid source type', () => {
  assert.throws(
    () => calculateWaterCoverage([], [{ id: 's1', type: 'well', x: 0, y: 0 }]),
    /Invalid source type/
  );
});

test('calculateWaterCoverage - throws on non-finite residents', () => {
  assert.throws(
    () => calculateWaterCoverage([{ id: 'h1', x: 0, y: 0, residents: NaN }], []),
    /non-negative finite number/
  );
});

test('calculateWaterCoverage - does not mutate input', () => {
  const housing = [{ id: 'h1', x: 5, y: 5 }];
  const sources = [{ id: 'r1', type: 'reservoir', x: 5, y: 5 }];
  const housingCopy = JSON.parse(JSON.stringify(housing));
  const sourcesCopy = JSON.parse(JSON.stringify(sources));
  calculateWaterCoverage(housing, sources);
  assert.deepEqual(housing, housingCopy);
  assert.deepEqual(sources, sourcesCopy);
});

test('getUnservedHousing - returns unserved housing with distance', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 10, y: 10, residents: 20 },
    { id: 'h3', x: 5, y: 5, residents: 30 }
  ];
  const sources = [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }];
  const result = getUnservedHousing(housing, sources);
  assert.equal(result.length, 2);
  assert.ok(result.some(h => h.id === 'h2'));
  assert.ok(result.some(h => h.id === 'h3'));
  assert.equal(result.find(h => h.id === 'h2').nearestSourceDistance, 20);
});

test('getUnservedHousing - returns empty when all served', () => {
  const housing = [{ id: 'h1', x: 5, y: 5, residents: 10 }];
  const sources = [{ id: 'r1', type: 'reservoir', x: 5, y: 5 }];
  const result = getUnservedHousing(housing, sources);
  assert.deepEqual(result, []);
});

test('getUnservedHousing - nearestSourceDistance is null when no sources', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 10 }];
  const result = getUnservedHousing(housing, []);
  assert.equal(result.length, 1);
  assert.equal(result[0].nearestSourceDistance, null);
});

test('getUnservedHousing - throws on negative coordinates', () => {
  assert.throws(
    () => getUnservedHousing([{ id: 'h1', x: -1, y: 0 }], []),
    /non-negative integer/
  );
});

test('calculateSourceLoad - returns load info per source', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 3, y: 3, residents: 20 },  // dist to r1 = 6 (covered), dist to r2 = 14
    { id: 'h3', x: 10, y: 10, residents: 30 }
  ];
  const sources = [
    { id: 'r1', type: 'reservoir', x: 0, y: 0, capacity: 50 },
    { id: 'r2', type: 'reservoir', x: 10, y: 10, capacity: 20 }
  ];
  const result = calculateSourceLoad(housing, sources);
  assert.equal(result.length, 2);
  assert.equal(result[0].sourceId, 'r1');
  // h1 (dist 0) and h2 (dist 6) covered by r1 = 30 residents
  assert.equal(result[0].totalResidents, 30);
  assert.equal(result[0].capacity, 50);
  assert.equal(result[0].loadRatio, 0.6);
  assert.equal(result[0].isOverloaded, false);
  // h3 (dist 0) covered by r2 = 30 residents
  assert.equal(result[1].totalResidents, 30);
  assert.equal(result[1].capacity, 20);
  assert.equal(result[1].loadRatio, 1.5);
  assert.equal(result[1].isOverloaded, true);
});

test('calculateSourceLoad - infinite capacity when not specified', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 100 }];
  const sources = [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }];
  const result = calculateSourceLoad(housing, sources);
  assert.equal(result[0].capacity, Infinity);
  assert.equal(result[0].loadRatio, 0);
  assert.equal(result[0].isOverloaded, false);
});

test('calculateSourceLoad - throws on negative capacity', () => {
  assert.throws(
    () => calculateSourceLoad([], [{ id: 'r1', type: 'reservoir', x: 0, y: 0, capacity: -10 }]),
    /non-negative finite number/
  );
});

test('gradeAqueductFailureImpact - no aqueducts returns none', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 10 }];
  const sources = [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }];
  const result = gradeAqueductFailureImpact([], housing, sources);
  assert.equal(result.impactLevel, 'none');
  assert.deepEqual(result.affectedHousing, []);
  assert.equal(result.affectedResidents, 0);
});

test('gradeAqueductFailureImpact - single aqueduct failure critical when sole connection', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 3, y: 3, residents: 20 }
  ];
  const sources = [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }];
  const aqueducts = [{ id: 'a1', x: 2, y: 2, connectedSourceId: 'r1' }];
  const result = gradeAqueductFailureImpact(aqueducts, housing, sources);
  // Both houses within range 6 of r1. Failure affects all 30 residents = 100% = critical
  assert.equal(result.impactLevel, 'critical');
  assert.equal(result.affectedResidents, 30);
  assert.deepEqual(result.failedAqueducts, ['a1']);
});

test('gradeAqueductFailureImpact - redundant aqueducts reduce impact', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 5, y: 5, residents: 20 }
  ];
  const sources = [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }];
  const aqueducts = [
    { id: 'a1', x: 1, y: 1, connectedSourceId: 'r1' },
    { id: 'a2', x: 2, y: 2, connectedSourceId: 'r1' }
  ];
  const result = gradeAqueductFailureImpact(aqueducts, housing, sources);
  assert.equal(result.impactLevel, 'none');
  assert.equal(result.affectedResidents, 0);
  assert.deepEqual(result.failedAqueducts, []);
});

test('gradeAqueductFailureImpact - partial impact when some housing has alternative sources', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },  // Only served by r1
    { id: 'h2', x: 10, y: 0, residents: 20 }, // Served by r1 and r2
    { id: 'h3', x: 20, y: 0, residents: 30 }  // Only served by r2
  ];
  const sources = [
    { id: 'r1', type: 'reservoir', x: 0, y: 0 },
    { id: 'r2', type: 'reservoir', x: 20, y: 0 }
  ];
  const aqueducts = [{ id: 'a1', x: 5, y: 0, connectedSourceId: 'r1' }];
  const result = gradeAqueductFailureImpact(aqueducts, housing, sources);
  assert.equal(result.affectedResidents, 10); // Only h1 affected
  assert.deepEqual(result.affectedHousing, ['h1']);
  assert.equal(result.impactLevel, 'low'); // 10/60 = 0.166...
});

test('gradeAqueductFailureImpact - throws on duplicate aqueduct id', () => {
  assert.throws(
    () => gradeAqueductFailureImpact([
      { id: 'a1', x: 0, y: 0 },
      { id: 'a1', x: 1, y: 1 }
    ], [], []),
    /Duplicate aqueduct id/
  );
});

test('gradeAqueductFailureImpact - throws on negative coordinates', () => {
  assert.throws(
    () => gradeAqueductFailureImpact([{ id: 'a1', x: -1, y: 0 }], [], []),
    /non-negative integer/
  );
});

test('analyzeWaterSystem - returns complete analysis', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 3, y: 3, residents: 20 },
    { id: 'h3', x: 10, y: 10, residents: 30 }
  ];
  const sources = [
    { id: 'r1', type: 'reservoir', x: 0, y: 0, capacity: 50 },
    { id: 'f1', type: 'fountain', x: 10, y: 10 }
  ];
  const aqueducts = [{ id: 'a1', x: 5, y: 5, connectedSourceId: 'r1' }];
  const result = analyzeWaterSystem({ housing, sources, aqueducts });
  assert.ok('coverage' in result);
  assert.ok('unservedHousing' in result);
  assert.ok('sourceLoads' in result);
  assert.ok('aqueductFailureImpact' in result);
  // r1 covers h1 (dist 0), h2 (dist 6); f1 covers h3 (dist 0)
  assert.equal(result.coverage.coverageRate, 1);
  assert.equal(result.unservedHousing.length, 0);
  assert.equal(result.sourceLoads.length, 2);
  // Aqueduct failure for r1 affects h1 and h2 (30 residents out of 60 total = 50% = high)
  assert.equal(result.aqueductFailureImpact.impactLevel, 'high');
});

test('analyzeWaterSystem - throws on invalid input type', () => {
  assert.throws(
    () => analyzeWaterSystem('invalid'),
    /Water input must be an object/
  );
});

test('analyzeWaterSystem - does not mutate input', () => {
  const input = {
    housing: [{ id: 'h1', x: 0, y: 0 }],
    sources: [{ id: 'r1', type: 'reservoir', x: 0, y: 0 }],
    aqueducts: [{ id: 'a1', x: 0, y: 0 }]
  };
  const copy = JSON.parse(JSON.stringify(input));
  analyzeWaterSystem(input);
  assert.deepEqual(input, copy);
});
