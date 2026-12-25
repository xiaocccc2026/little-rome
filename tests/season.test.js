import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FESTIVALS,
  SEASONAL_COEFFICIENTS,
  getSeasonFromMonth,
  getFestivalsByMonth,
  getFestivalsBySeason,
  isFestivalActive,
  getActiveFestival,
  getSeasonalCoefficients,
  getSeasonalCoefficientsByMonth
} from '../src/season.js';

test('getSeasonFromMonth assigns all months across four season boundaries', () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, index) => getSeasonFromMonth(index + 1)),
    [
      'spring', 'spring', 'spring',
      'summer', 'summer', 'summer',
      'autumn', 'autumn', 'autumn',
      'winter', 'winter', 'winter'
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

test('festival queries follow the months of 30 days the game has', () => {
  // The Ludi Romani run 12 days from 16 August-of-the-game to the 27th.
  assert.ok(getFestivalsByMonth(8).some(festival => festival.id === 'ludi_romani'));
  assert.ok(getFestivalsBySeason('autumn').some(festival => festival.id === 'ludi_romani'));
  assert.equal(isFestivalActive('ludi_romani', 8, 16), true);
  assert.equal(isFestivalActive('ludi_romani', 8, 27), true);
  assert.equal(isFestivalActive('ludi_romani', 8, 28), false);
  assert.equal(getActiveFestival(2, 6).id, 'floralia');
  assert.equal(getActiveFestival(2, 7), null);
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
  for (const [month, day] of [[2, 31], [4, 31], [6, 0], [1, 1.5], [1, '1']]) {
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
