'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  FESTIVALS,
  SEASONAL_COEFFICIENTS,
  getSeasonFromMonth,
  getFestivalsByMonth,
  getFestivalsBySeason,
  isFestivalActive,
  getActiveFestival,
  getSeasonalCoefficients,
  getSeasonalCoefficientsByMonth
} = require('../src/season');

test('getSeasonFromMonth assigns all months across four season boundaries', () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, index) => getSeasonFromMonth(index + 1)),
    [
      'winter', 'winter', 'spring',
      'spring', 'spring', 'summer',
      'summer', 'summer', 'autumn',
      'autumn', 'autumn', 'winter'
    ]
  );
});

test('Roman festival calendar has at least four uniquely identified festivals', () => {
  assert.ok(FESTIVALS.length >= 4);
  assert.equal(new Set(FESTIVALS.map(festival => festival.id)).size, FESTIVALS.length);
  assert.ok(FESTIVALS.every(festival =>
    festival.name && festival.effectTags.length > 0 && festival.duration > 0
  ));
});

test('festival queries include dates crossing into the following month', () => {
  assert.ok(getFestivalsByMonth(4).some(festival => festival.id === 'floralia'));
  assert.ok(getFestivalsByMonth(5).some(festival => festival.id === 'floralia'));
  assert.ok(getFestivalsBySeason('spring').some(festival => festival.id === 'floralia'));
  assert.equal(isFestivalActive('floralia', 4, 28), true);
  assert.equal(isFestivalActive('floralia', 5, 3), true);
  assert.equal(isFestivalActive('floralia', 5, 4), false);
  assert.equal(getActiveFestival(5, 3).id, 'floralia');
  assert.equal(getActiveFestival(5, 4), null);
});

test('seasonal coefficients are finite, positive, and bounded', () => {
  for (const season of Object.keys(SEASONAL_COEFFICIENTS)) {
    const coefficients = getSeasonalCoefficients(season);
    assert.ok(Object.keys(coefficients).length > 0);
    for (const value of Object.values(coefficients)) {
      assert.ok(Number.isFinite(value) && value > 0 && value <= 2);
    }
  }
});

test('seasonal coefficients by month match the month season', () => {
  for (let month = 1; month <= 12; month++) {
    assert.strictEqual(
      getSeasonalCoefficientsByMonth(month),
      getSeasonalCoefficients(getSeasonFromMonth(month))
    );
  }
});

test('month and date inputs reject invalid ranges and non-integers', () => {
  for (const month of [0, 13, 1.5, '1', NaN]) {
    assert.throws(() => getSeasonFromMonth(month), RangeError);
    assert.throws(() => getFestivalsByMonth(month), RangeError);
  }
  for (const [month, day] of [[2, 30], [4, 31], [6, 0], [1, 1.5], [1, '1']]) {
    assert.throws(() => getActiveFestival(month, day), RangeError);
    assert.throws(() => isFestivalActive('floralia', month, day), RangeError);
  }
});

test('invalid season and festival identifiers are rejected', () => {
  for (const season of ['', 'Spring', null, undefined]) {
    assert.throws(() => getSeasonalCoefficients(season), RangeError);
    assert.throws(() => getFestivalsBySeason(season), RangeError);
  }
  assert.throws(() => isFestivalActive('unknown', 1, 1), RangeError);
});
