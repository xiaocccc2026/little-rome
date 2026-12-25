import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { yearWords } from '../src/i18n-year.js';
import { curveOf } from '../src/year-view.js';
import { MOMENTS_SHOWN, YEARS_KEPT, headlineOf, isYearbook, pickMoments, recordMonth, startYearbook, yearsOf } from '../src/yearbook.js';
import { playCity } from './play-city.mjs';

function bookOn(day = 1, city = createGameState()) {
  city.gameDay = day;
  city.events.day = day;
  startYearbook(city);
  return city;
}
// On to the first day of the next month.
function month(city, change = () => {}) {
  city.gameDay = (Math.floor((city.gameDay - 1) / 30) + 1) * 30 + 1;
  city.events.day = city.gameDay;
  change(city);
  return recordMonth(city);
}

test('each month is one point, and the twelfth closes the year', () => {
  const city = bookOn();
  assert.deepEqual(yearsOf(city.yearbook).map(({ year, open, months }) => [year, open, months.length]), [[1, true, 0]]);
  for (let index = 1; index < 12; index += 1) assert.equal(month(city, () => { city.denarii = 1000 + index; }), null);
  assert.equal(city.yearbook.months.length, 11);
  assert.equal(city.yearbook.months[4].money, 1005);
  assert.equal(city.yearbook.unread, false);
  const done = month(city, () => { city.denarii = 5000; });
  assert.deepEqual([done.year, done.months.length, done.start.money, done.months.at(-1).money], [1, 12, 2450, 5000]);
  assert.equal(done.start.population, 186);
  assert.ok(done.months.every(({ happiness }) => happiness >= 0 && happiness <= 100));
  assert.deepEqual([city.yearbook.months, city.yearbook.moments, city.yearbook.unread], [[], [], true]);
  assert.deepEqual([city.yearbook.start.day, city.yearbook.start.money], [361, 5000]);
});

test('only the last ten years are kept', () => {
  const city = bookOn();
  for (let index = 0; index < 12 * 12; index += 1) month(city);
  assert.equal(city.yearbook.years.length, YEARS_KEPT);
  assert.deepEqual([city.yearbook.years[0].year, city.yearbook.years.at(-1).year], [3, 12]);
  assert.ok(isYearbook(city.yearbook));
});

test('what happened is told once, in the month it happened', () => {
  const city = bookOn();
  month(city, () => {
    city.buildings.push({ kind: 'school', x: 1, y: 1 });
    city.population = 310;
  });
  month(city, () => {
    city.buildings = city.buildings.filter(({ kind }) => kind !== 'school');
    city.events.fires = [45];
  });
  month(city, () => {
    city.buildings.push({ kind: 'school', x: 1, y: 1 }); // not the first one any more
    city.events.held = [{ day: 50, size: 'big' }]; // promised for Cerealia, on day 61
  });
  month(city, () => { city.mostPeople = 520; city.population = 520; city.built['district-north'] = 1; });
  month(city, () => { city.foodStock = 0; });
  month(city); // still hungry: no news
  assert.deepEqual(city.yearbook.moments, [
    { day: 30, key: 'people', params: { count: 300 } },
    { day: 30, key: 'first', params: { kinds: ['school'] } },
    { day: 45, key: 'fire', params: {} },
    { day: 61, key: 'bigFestival', params: { festival: 'ceres' } },
    { day: 120, key: 'title', params: { title: 'village' } }, // says more than "500 people"
    { day: 120, key: 'grown', params: { kinds: ['district-north'] } },
    { day: 150, key: 'hunger', params: {} }
  ]);
});

test('a year tells six moments at most, the big ones, in order', () => {
  const start = { day: 1, population: 100, money: 1000, happiness: 40 };
  const months = Array.from({ length: 12 }, (_, index) => ({ population: 110 + index * (index === 5 ? 9 : 5), money: 900 - index, happiness: 50 }));
  const moments = [
    { day: 30, key: 'first', params: { kinds: ['well'] } }, { day: 60, key: 'people', params: { count: 200 } }, { day: 90, key: 'first', params: { kinds: ['school'] } },
    { day: 119, key: 'fire', params: {} }, { day: 150, key: 'people', params: { count: 300 } }, { day: 180, key: 'first', params: { kinds: ['clinic'] } },
    { day: 210, key: 'hunger', params: {} }, { day: 285, key: 'festival', params: { festival: 'saturnalia' } },
    { day: 330, key: 'title', params: { title: 'town' } }, { day: 360, key: 'landmark', params: { kinds: ['arena'] } }
  ];
  const picked = pickMoments({ start, months, moments });
  assert.equal(picked.length, MOMENTS_SHOWN);
  assert.deepEqual(picked.map(({ day }) => day), picked.map(({ day }) => day).sort((a, b) => a - b));
  assert.deepEqual(picked.map(({ key }) => key), ['first', 'first', 'people', 'hunger', 'title', 'landmark']);
  assert.equal(picked[2].params.count, 300); // the higher of the two
  assert.equal(headlineOf({ start, months, moments: picked }).params.kinds[0], 'arena');
});

test('the busiest and the most expensive month are found in the curves', () => {
  const year = {
    start: { day: 95, population: 100, money: 1000, happiness: 40 }, // began in the fourth month
    months: [{ population: 104, money: 1100, happiness: 42 }, { population: 140, money: 500, happiness: 41 }, { population: 150, money: 450, happiness: 60 }],
    moments: []
  };
  assert.deepEqual(pickMoments(year), [
    { day: 150, key: 'newcomers', params: { count: 36 } }, { day: 150, key: 'worstMoney', params: { amount: 600 } },
    { day: 180, key: 'happiest', params: { score: 60 } }
  ]);
  assert.equal(headlineOf(year).key, 'boom');
  assert.equal(headlineOf({ ...year, months: [] }).key, 'begun');
});

test('a year that begins in the middle has fewer points, and its curve starts there', () => {
  const city = bookOn(195);
  const only = curveOf(yearsOf(city.yearbook)[0], 'population', 20);
  assert.equal(only.points.length, 1);
  assert.ok(only.points[0].every(Number.isFinite));
  let done = null;
  while (!done) done = month(city);
  assert.deepEqual([done.year, done.months.length, city.gameDay], [1, 6, 361]);
  const { points } = curveOf(done, 'money', 100);
  assert.equal(points.length, 7);
  assert.ok(points[0][0] > 120 && points.at(-1)[0] === 234); // past the middle, up to the edge
  assert.ok(points.every(([x], index) => !index || x > points[index - 1][0]));
  assert.ok(isYearbook(city.yearbook));
});

test('an old save has no book and begins one today', () => {
  const city = createGameState();
  city.gameDay = 200;
  const saved = serializeCity(city);
  delete saved.yearbook;
  const restored = restoreCity(saved);
  assert.equal(restored.yearbook, null);
  startYearbook(restored);
  assert.equal(restored.yearbook.start.day, 200);
  assert.deepEqual(restoreCity(serializeCity(restored)), restored);
});

test('years of real play come back from a save, with something to read', () => {
  const city = bookOn();
  const closed = [];
  playCity({
    years: 2, city, answer: ({ options }) => options.find(({ affordable }) => affordable).id,
    onDay: (_, day) => {
      if (day > 1 && (day - 1) % 30 === 0) closed.push(recordMonth(city));
    }
  });
  const year = closed.find(Boolean);
  assert.equal(year.months.length, 12);
  assert.ok(year.moments.length >= 3 && year.moments.length <= MOMENTS_SHOWN);
  assert.ok(year.moments.every(({ day }) => day >= 1 && day <= 360));
  assert.deepEqual(restoreCity(serializeCity(city)).yearbook, city.yearbook);
});

test('a broken book is refused', () => {
  const good = () => { const city = bookOn(); for (let index = 0; index < 14; index += 1) month(city); return city.yearbook; };
  assert.ok(isYearbook(good()) && isYearbook(null));
  for (const junk of [undefined, 1, 'book', {}, []]) assert.equal(isYearbook(junk), false);
  for (const spoil of [
    (book) => { delete book.from; }, (book) => { book.from.kinds = 'school'; }, (book) => { book.months[0].money = null; },
    (book) => { book.moments = [{ day: 3, key: 'dragon', params: {} }]; }, (book) => { book.moments = [{ day: 3, key: 'title', params: { title: 'empire' } }]; },
    (book) => { book.start.day = 0; }, (book) => { book.years = [{ year: 1 }]; }, (book) => { book.years = Array(YEARS_KEPT + 1).fill(book.years[0]); },
    (book) => { book.unread = 'yes'; }
  ]) {
    const book = good();
    spoil(book);
    assert.equal(isYearbook(book), false, spoil.toString());
    assert.throws(() => restoreCity({ ...serializeCity(createGameState()), yearbook: book }), /yearbook/);
  }
});

test('every moment and headline has its words', () => {
  const words = yearWords['zh-TW'];
  for (const key of ['title', 'landmark', 'grown', 'people', 'first', 'hunger', 'fire', 'bigFestival', 'festival', 'newcomers', 'worstMoney', 'happiest']) assert.ok(words[`yearMoment_${key}`], key);
  for (const key of ['landmark', 'title', 'grown', 'golden', 'boom', 'rich', 'hungry', 'fewer', 'hard', 'calm', 'begun']) assert.ok(words[`yearHead_${key}`], key);
  assert.equal(translations.ja.yearReport, yearWords.ja.yearReport);
});
