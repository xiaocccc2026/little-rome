'use strict';

const AGE_GROUPS = Object.freeze(['child', 'adult', 'elder']);
const GENDERS = Object.freeze(['female', 'male']);

function assertRecord(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be a non-null object`);
  }
}

function analyzeCensus(groups, options = {}) {
  if (!Array.isArray(groups)) {
    throw new TypeError('groups must be an array');
  }
  assertRecord(options, 'options');

  const averageHouseholdSize = options.averageHouseholdSize === undefined
    ? 4
    : options.averageHouseholdSize;
  if (typeof averageHouseholdSize !== 'number') {
    throw new TypeError('averageHouseholdSize must be a number');
  }
  if (!Number.isFinite(averageHouseholdSize) || averageHouseholdSize <= 0) {
    throw new RangeError('averageHouseholdSize must be a positive finite number');
  }

  const byAge = { child: 0, adult: 0, elder: 0 };
  const byGender = { female: 0, male: 0 };
  const seen = new Set();

  for (const group of groups) {
    assertRecord(group, 'Each group');

    if (typeof group.ageGroup !== 'string') {
      throw new TypeError('Each group ageGroup must be a string');
    }
    if (!AGE_GROUPS.includes(group.ageGroup)) {
      throw new RangeError(`Invalid ageGroup: ${group.ageGroup}`);
    }
    if (typeof group.gender !== 'string') {
      throw new TypeError('Each group gender must be a string');
    }
    if (!GENDERS.includes(group.gender)) {
      throw new RangeError(`Invalid gender: ${group.gender}`);
    }
    if (typeof group.count !== 'number') {
      throw new TypeError('Each group count must be a number');
    }
    if (!Number.isInteger(group.count) || group.count < 0) {
      throw new RangeError('Each group count must be a non-negative integer');
    }

    const key = `${group.ageGroup}:${group.gender}`;
    if (seen.has(key)) {
      throw new RangeError(`Duplicate census group: ${key}`);
    }
    seen.add(key);
    byAge[group.ageGroup] += group.count;
    byGender[group.gender] += group.count;
  }

  const total = byAge.child + byAge.adult + byAge.elder;
  const shares = {
    child: total === 0 ? 0 : byAge.child / total,
    adult: total === 0 ? 0 : byAge.adult / total,
    elder: total === 0 ? 0 : byAge.elder / total,
    female: total === 0 ? 0 : byGender.female / total
  };
  const laborForce = byAge.adult;
  const dependents = byAge.child + byAge.elder;
  const flags = [];

  if (shares.elder > 0.25) flags.push('aging');
  if (shares.child > 0.35) flags.push('youthful');
  if (laborForce === 0 && total > 0) flags.push('no-workforce');

  return {
    total,
    byAge,
    byGender,
    shares,
    laborForce,
    dependents,
    dependencyRatio: laborForce === 0 ? null : dependents / laborForce,
    workforceShare: total === 0 ? 0 : laborForce / total,
    estimatedHouseholds: total === 0 ? 0 : Math.ceil(total / averageHouseholdSize),
    flags
  };
}

module.exports = {
  AGE_GROUPS,
  GENDERS,
  analyzeCensus
};
