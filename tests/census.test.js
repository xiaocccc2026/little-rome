'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  AGE_GROUPS,
  GENDERS,
  analyzeCensus
} = require('../src/census');

test('census enums are frozen and have the expected values', () => {
  assert.deepEqual(AGE_GROUPS, ['child', 'adult', 'elder']);
  assert.deepEqual(GENDERS, ['female', 'male']);
  assert.equal(Object.isFrozen(AGE_GROUPS), true);
  assert.equal(Object.isFrozen(GENDERS), true);
});

test('analyzeCensus aggregates normal census data', () => {
  const result = analyzeCensus([
    { ageGroup: 'child', gender: 'female', count: 10 },
    { ageGroup: 'child', gender: 'male', count: 10 },
    { ageGroup: 'adult', gender: 'female', count: 20 },
    { ageGroup: 'adult', gender: 'male', count: 30 },
    { ageGroup: 'elder', gender: 'female', count: 5 },
    { ageGroup: 'elder', gender: 'male', count: 5 }
  ]);

  assert.equal(result.total, 80);
  assert.deepEqual(result.byAge, { child: 20, adult: 50, elder: 10 });
  assert.deepEqual(result.byGender, { female: 35, male: 45 });
  assert.deepEqual(result.shares, {
    child: 0.25,
    adult: 0.625,
    elder: 0.125,
    female: 0.4375
  });
  assert.equal(result.laborForce, 50);
  assert.equal(result.dependents, 30);
  assert.equal(result.dependencyRatio, 0.6);
  assert.equal(result.workforceShare, 0.625);
  assert.equal(result.estimatedHouseholds, 20);
  assert.deepEqual(result.flags, []);
});

test('missing age and gender groups default to zero', () => {
  const result = analyzeCensus([
    { ageGroup: 'adult', gender: 'male', count: 12 }
  ]);

  assert.equal(result.total, 12);
  assert.deepEqual(result.byAge, { child: 0, adult: 12, elder: 0 });
  assert.deepEqual(result.byGender, { female: 0, male: 12 });
  assert.deepEqual(result.shares, {
    child: 0,
    adult: 1,
    elder: 0,
    female: 0
  });
});

test('empty census returns zero totals and a null dependency ratio', () => {
  const result = analyzeCensus([]);

  assert.equal(result.total, 0);
  assert.deepEqual(result.byAge, { child: 0, adult: 0, elder: 0 });
  assert.deepEqual(result.byGender, { female: 0, male: 0 });
  assert.deepEqual(result.shares, { child: 0, adult: 0, elder: 0, female: 0 });
  assert.equal(result.laborForce, 0);
  assert.equal(result.dependents, 0);
  assert.equal(result.dependencyRatio, null);
  assert.equal(result.workforceShare, 0);
  assert.equal(result.estimatedHouseholds, 0);
  assert.deepEqual(result.flags, []);
});

test('zero adult labor force returns null dependencyRatio and no-workforce flag', () => {
  const result = analyzeCensus([
    { ageGroup: 'child', gender: 'female', count: 10 },
    { ageGroup: 'elder', gender: 'male', count: 10 }
  ]);

  assert.equal(result.laborForce, 0);
  assert.equal(result.dependents, 20);
  assert.equal(result.dependencyRatio, null);
  assert.equal(result.workforceShare, 0);
  assert.equal(result.flags.includes('no-workforce'), true);
});

test('estimatedHouseholds uses ceiling and the default household size', () => {
  assert.equal(analyzeCensus([
    { ageGroup: 'adult', gender: 'female', count: 10 }
  ]).estimatedHouseholds, 3);

  assert.equal(analyzeCensus([
    { ageGroup: 'adult', gender: 'female', count: 10 }
  ], { averageHouseholdSize: 3 }).estimatedHouseholds, 4);
});

test('flags are emitted in aging, youthful, no-workforce order', () => {
  const result = analyzeCensus([
    { ageGroup: 'child', gender: 'female', count: 36 },
    { ageGroup: 'elder', gender: 'male', count: 26 }
  ]);

  assert.equal(result.total, 62);
  assert.deepEqual(result.flags, ['aging', 'youthful', 'no-workforce']);
});

test('no aging or youthful flags occur at exact boundaries', () => {
  const result = analyzeCensus([
    { ageGroup: 'child', gender: 'female', count: 35 },
    { ageGroup: 'adult', gender: 'male', count: 40 },
    { ageGroup: 'elder', gender: 'female', count: 25 }
  ]);

  assert.equal(result.shares.child, 0.35);
  assert.equal(result.shares.elder, 0.25);
  assert.deepEqual(result.flags, []);
});

test('no aging or youthful flags occur for non-trigger shares', () => {
  const result = analyzeCensus([
    { ageGroup: 'child', gender: 'female', count: 20 },
    { ageGroup: 'adult', gender: 'male', count: 60 },
    { ageGroup: 'elder', gender: 'female', count: 20 }
  ]);

  assert.deepEqual(result.flags, []);
});

test('rejects malformed groups and group entries', () => {
  assert.throws(() => analyzeCensus(), /groups must be an array/);
  assert.throws(() => analyzeCensus(null), /groups must be an array/);
  assert.throws(() => analyzeCensus('not-an-array'), /groups must be an array/);
  assert.throws(() => analyzeCensus([null]), /Each group must be a non-null object/);
  assert.throws(() => analyzeCensus([[]]), /Each group must be a non-null object/);
});

test('rejects malformed age and gender enums', () => {
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'teen', gender: 'female', count: 1 }]),
    /ageGroup/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'unknown', count: 1 }]),
    /gender/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: '', gender: 'male', count: 1 }]),
    /ageGroup/
  );
});

test('rejects malformed counts', () => {
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'male', count: -1 }]),
    /count/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'male', count: 1.5 }]),
    /count/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'male', count: NaN }]),
    /count/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'male', count: Infinity }]),
    /count/
  );
  assert.throws(
    () => analyzeCensus([{ ageGroup: 'adult', gender: 'male', count: '1' }]),
    /count/
  );
});

test('rejects duplicate ageGroup and gender pairs', () => {
  assert.throws(
    () => analyzeCensus([
      { ageGroup: 'adult', gender: 'female', count: 2 },
      { ageGroup: 'adult', gender: 'female', count: 3 }
    ]),
    /Duplicate census group/
  );
});

test('rejects malformed options and averageHouseholdSize', () => {
  assert.throws(() => analyzeCensus([], null), /options must be a non-null object/);
  assert.throws(() => analyzeCensus([], []), /options must be a non-null object/);
  assert.throws(
    () => analyzeCensus([], { averageHouseholdSize: 0 }),
    /averageHouseholdSize/
  );
  assert.throws(
    () => analyzeCensus([], { averageHouseholdSize: -1 }),
    /averageHouseholdSize/
  );
  assert.throws(
    () => analyzeCensus([], { averageHouseholdSize: NaN }),
    /averageHouseholdSize/
  );
  assert.throws(
    () => analyzeCensus([], { averageHouseholdSize: Infinity }),
    /averageHouseholdSize/
  );
  assert.throws(
    () => analyzeCensus([], { averageHouseholdSize: '4' }),
    /averageHouseholdSize/
  );
});

test('analyzeCensus does not mutate input groups or options', () => {
  const groups = [
    { ageGroup: 'child', gender: 'female', count: 2 },
    { ageGroup: 'adult', gender: 'male', count: 8 }
  ];
  const options = Object.freeze({ averageHouseholdSize: 3 });
  const originalGroups = JSON.parse(JSON.stringify(groups));

  analyzeCensus(groups, options);

  assert.deepEqual(groups, originalGroups);
  assert.equal(options.averageHouseholdSize, 3);
});
