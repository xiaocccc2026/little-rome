'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  EDUCATION_TYPES,
  DEFAULT_EDUCATION_RANGE,
  DEFAULT_CULTURE_WEIGHTS,
  calculateEducationCoverage,
  getUnservedHousing,
  calculateFacilityLoad,
  calculateCultureScore,
  analyzeEducationSystem
} = require('../src/education');

test('EDUCATION_TYPES exports school, library, and theater', () => {
  assert.deepEqual(EDUCATION_TYPES, ['school', 'library', 'theater']);
});

test('DEFAULT_EDUCATION_RANGE has correct default ranges', () => {
  assert.equal(DEFAULT_EDUCATION_RANGE.school, 4);
  assert.equal(DEFAULT_EDUCATION_RANGE.library, 6);
  assert.equal(DEFAULT_EDUCATION_RANGE.theater, 8);
});

test('DEFAULT_CULTURE_WEIGHTS has correct weights', () => {
  assert.equal(DEFAULT_CULTURE_WEIGHTS.school, 1);
  assert.equal(DEFAULT_CULTURE_WEIGHTS.library, 2);
  assert.equal(DEFAULT_CULTURE_WEIGHTS.theater, 3);
});

test('calculateEducationCoverage - empty housing returns full coverage', () => {
  const result = calculateEducationCoverage([], [
    { id: 's1', type: 'school', x: 5, y: 5 }
  ]);
  assert.equal(result.coverageRate, 1);
  assert.equal(result.totalHousing, 0);
  assert.deepEqual(result.coveredHousing, []);
});

test('calculateEducationCoverage - school covers housing within range', () => {
  const housing = [
    { id: 'h1', x: 5, y: 5, residents: 10 },
    { id: 'h2', x: 8, y: 5, residents: 20 },
    { id: 'h3', x: 12, y: 5, residents: 30 }
  ];
  const facilities = [{ id: 's1', type: 'school', x: 5, y: 5 }];
  const result = calculateEducationCoverage(housing, facilities);
  assert.equal(result.totalHousing, 3);
  assert.equal(result.coverageRate, 2 / 3);
  assert.deepEqual(result.coveredHousing, ['h1', 'h2']);
});

test('calculateEducationCoverage - library covers larger range', () => {
  const housing = [
    { id: 'h1', x: 5, y: 5, residents: 10 },
    { id: 'h2', x: 10, y: 5, residents: 20 }
  ];
  const facilities = [{ id: 'l1', type: 'library', x: 5, y: 5 }];
  const result = calculateEducationCoverage(housing, facilities);
  assert.equal(result.coverageRate, 1);
  assert.deepEqual(result.coveredHousing, ['h1', 'h2']);
});

test('calculateEducationCoverage - theater covers largest range', () => {
  const housing = [
    { id: 'h1', x: 5, y: 5, residents: 10 },
    { id: 'h2', x: 12, y: 5, residents: 20 }
  ];
  const facilities = [{ id: 't1', type: 'theater', x: 5, y: 5 }];
  const result = calculateEducationCoverage(housing, facilities);
  assert.equal(result.coverageRate, 1);
  assert.deepEqual(result.coveredHousing, ['h1', 'h2']);
});

test('calculateEducationCoverage - custom range overrides default', () => {
  const housing = [{ id: 'h1', x: 10, y: 10, residents: 10 }];
  const facilities = [{ id: 's1', type: 'school', x: 5, y: 5, range: 10 }];
  const result = calculateEducationCoverage(housing, facilities);
  assert.equal(result.coverageRate, 1);
});

test('calculateEducationCoverage - multiple facilities cover housing', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 10, y: 10, residents: 20 },
    { id: 'h3', x: 5, y: 5, residents: 30 }
  ];
  const facilities = [
    { id: 's1', type: 'school', x: 0, y: 0 },
    { id: 's2', type: 'school', x: 10, y: 10 }
  ];
  const result = calculateEducationCoverage(housing, facilities);
  assert.equal(result.coverageRate, 2 / 3);
  assert.deepEqual(result.coveredHousing.sort(), ['h1', 'h2'].sort());
});

test('calculateEducationCoverage - throws on negative coordinates', () => {
  assert.throws(
    () => calculateEducationCoverage([{ id: 'h1', x: -1, y: 0 }], []),
    /non-negative integer/
  );
});

test('calculateEducationCoverage - throws on duplicate housing id', () => {
  assert.throws(
    () => calculateEducationCoverage([
      { id: 'h1', x: 0, y: 0 },
      { id: 'h1', x: 1, y: 1 }
    ], []),
    /Duplicate housing id/
  );
});

test('calculateEducationCoverage - throws on invalid facility type', () => {
  assert.throws(
    () => calculateEducationCoverage([], [{ id: 's1', type: 'university', x: 0, y: 0 }]),
    /Invalid facility type/
  );
});

test('calculateEducationCoverage - throws on non-finite residents', () => {
  assert.throws(
    () => calculateEducationCoverage([{ id: 'h1', x: 0, y: 0, residents: NaN }], []),
    /non-negative finite number/
  );
});

test('calculateEducationCoverage - does not mutate input', () => {
  const housing = [{ id: 'h1', x: 5, y: 5 }];
  const facilities = [{ id: 's1', type: 'school', x: 5, y: 5 }];
  const housingCopy = JSON.parse(JSON.stringify(housing));
  const facilitiesCopy = JSON.parse(JSON.stringify(facilities));
  calculateEducationCoverage(housing, facilities);
  assert.deepEqual(housing, housingCopy);
  assert.deepEqual(facilities, facilitiesCopy);
});

test('getUnservedHousing - returns unserved housing with distance', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 10, y: 10, residents: 20 },
    { id: 'h3', x: 5, y: 5, residents: 30 }
  ];
  const facilities = [{ id: 's1', type: 'school', x: 0, y: 0 }];
  const result = getUnservedHousing(housing, facilities);
  assert.equal(result.length, 2);
  assert.ok(result.some(h => h.id === 'h2'));
  assert.ok(result.some(h => h.id === 'h3'));
  assert.equal(result.find(h => h.id === 'h2').nearestFacilityDistance, 20);
});

test('getUnservedHousing - returns empty when all served', () => {
  const housing = [{ id: 'h1', x: 5, y: 5, residents: 10 }];
  const facilities = [{ id: 's1', type: 'school', x: 5, y: 5 }];
  const result = getUnservedHousing(housing, facilities);
  assert.deepEqual(result, []);
});

test('getUnservedHousing - nearestFacilityDistance is null when no facilities', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 10 }];
  const result = getUnservedHousing(housing, []);
  assert.equal(result.length, 1);
  assert.equal(result[0].nearestFacilityDistance, null);
});

test('getUnservedHousing - throws on negative coordinates', () => {
  assert.throws(
    () => getUnservedHousing([{ id: 'h1', x: -1, y: 0 }], []),
    /non-negative integer/
  );
});

test('calculateFacilityLoad - returns load info per facility', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 3, y: 3, residents: 20 },
    { id: 'h3', x: 10, y: 10, residents: 30 }
  ];
  const facilities = [
    { id: 's1', type: 'school', x: 0, y: 0, capacity: 50 },
    { id: 's2', type: 'school', x: 10, y: 10, capacity: 20 }
  ];
  const result = calculateFacilityLoad(housing, facilities);
  assert.equal(result.length, 2);
  assert.equal(result[0].facilityId, 's1');
  // School range is 4. h1 at dist 0 covered (10 residents). h2 at dist 6 NOT covered.
  assert.equal(result[0].totalResidents, 10);
  assert.equal(result[0].capacity, 50);
  assert.equal(result[0].loadRatio, 0.2);
  assert.equal(result[0].isOverloaded, false);
  // s2 at (10,10): h3 at dist 0 covered (30 residents)
  assert.equal(result[1].totalResidents, 30);
  assert.equal(result[1].capacity, 20);
  assert.equal(result[1].loadRatio, 1.5);
  assert.equal(result[1].isOverloaded, true);
});

test('calculateFacilityLoad - infinite capacity when not specified', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 100 }];
  const facilities = [{ id: 's1', type: 'school', x: 0, y: 0 }];
  const result = calculateFacilityLoad(housing, facilities);
  assert.equal(result[0].capacity, Infinity);
  assert.equal(result[0].loadRatio, 0);
  assert.equal(result[0].isOverloaded, false);
});

test('calculateFacilityLoad - throws on negative capacity', () => {
  assert.throws(
    () => calculateFacilityLoad([], [{ id: 's1', type: 'school', x: 0, y: 0, capacity: -10 }]),
    /non-negative finite number/
  );
});

test('calculateCultureScore - no housing returns zero score', () => {
  const result = calculateCultureScore([], [
    { id: 's1', type: 'school', x: 0, y: 0 }
  ]);
  assert.equal(result.score, 0);
  assert.equal(result.totalResidents, 0);
});

test('calculateCultureScore - no facilities returns zero score', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 10 }];
  const result = calculateCultureScore(housing, []);
  assert.equal(result.score, 0);
  assert.equal(result.totalResidents, 10);
});

test('calculateCultureScore - calculates score based on coverage and weights', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 10, y: 0, residents: 20 }
  ];
  const facilities = [
    { id: 's1', type: 'school', x: 0, y: 0 },
    { id: 't1', type: 'theater', x: 10, y: 0 }
  ];
  const result = calculateCultureScore(housing, facilities);
  // h1 covered by school (weight 1): 10 * 1 = 10
  // h2 covered by theater (weight 3): 20 * 3 = 60
  // total weighted = 70
  // max possible = 30 * 3 = 90
  // score = 70/90 = 0.777...
  assert.equal(result.totalResidents, 30);
  assert.ok(result.score > 0.77 && result.score < 0.78);
  assert.equal(result.breakdown.school, 10);
  assert.equal(result.breakdown.theater, 60);
  assert.equal(result.breakdown.library, 0);
});

test('calculateCultureScore - custom weights override defaults', () => {
  const housing = [{ id: 'h1', x: 0, y: 0, residents: 10 }];
  const facilities = [{ id: 's1', type: 'school', x: 0, y: 0 }];
  const result = calculateCultureScore(housing, facilities, { school: 5 });
  // 10 * 5 = 50, max possible = 10 * 3 = 30 (theater weight is still 3 for max)
  // Actually max is based on DEFAULT_CULTURE_WEIGHTS max (theater = 3)
  // So maxPossible = 10 * 3 = 30, score = 50/30 = 1 (capped)
  assert.equal(result.score, 1);
});

test('calculateCultureScore - throws on invalid weights', () => {
  assert.throws(
    () => calculateCultureScore([], [], 'invalid'),
    /weights must be an object/
  );
  assert.throws(
    () => calculateCultureScore([], [], { school: -1 }),
    /Weight for school must be a non-negative finite number/
  );
  assert.throws(
    () => calculateCultureScore([], [], { school: NaN }),
    /Weight for school must be a non-negative finite number/
  );
});

test('analyzeEducationSystem - returns complete analysis', () => {
  const housing = [
    { id: 'h1', x: 0, y: 0, residents: 10 },
    { id: 'h2', x: 3, y: 3, residents: 20 },
    { id: 'h3', x: 10, y: 10, residents: 30 }
  ];
  const facilities = [
    { id: 's1', type: 'school', x: 0, y: 0, capacity: 50 },
    { id: 'l1', type: 'library', x: 10, y: 10 }
  ];
  const result = analyzeEducationSystem(housing, facilities);
  assert.ok('coverage' in result);
  assert.ok('unservedHousing' in result);
  assert.ok('facilityLoads' in result);
  assert.ok('cultureScore' in result);
  assert.equal(result.coverage.coverageRate, 2 / 3);
  assert.equal(result.unservedHousing.length, 1);
  assert.equal(result.facilityLoads.length, 2);
});

test('analyzeEducationSystem - throws on invalid input type', () => {
  assert.throws(
    () => analyzeEducationSystem('invalid'),
    /housing must be an array/
  );
  assert.throws(
    () => analyzeEducationSystem([], 'invalid'),
    /facilities must be an array/
  );
});

test('analyzeEducationSystem - does not mutate input', () => {
  const housing = [{ id: 'h1', x: 0, y: 0 }];
  const facilities = [{ id: 's1', type: 'school', x: 0, y: 0 }];
  const copyHousing = JSON.parse(JSON.stringify(housing));
  const copyFacilities = JSON.parse(JSON.stringify(facilities));
  analyzeEducationSystem(housing, facilities);
  assert.deepEqual(housing, copyHousing);
  assert.deepEqual(facilities, copyFacilities);
});