import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { takeBadges } from '../src/codex.js';
import { GIFT_IDS, beginCity } from '../src/difficulty.js';
import { arrivalRate } from '../src/events.js';
import { createGameState, foodPerMonth, settleCityMonth } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { DIFFICULTY_IDS, SCENARIOS, SCENARIO_IDS, challengeDays } from '../src/scenarios.js';
import { takeEnding } from '../src/titles.js';
import { playCity } from './play-city.mjs';

const CHALLENGES = SCENARIO_IDS.filter((id) => SCENARIOS[id].challenge);
// Plays until the ending; returns the day, the city and the worst of the way.
const playThrough = (start, options = {}) => {
  let ended = null;
  const { city, seen } = playCity({
    city: beginCity(start), years: 2.5, ...options,
    onDay: (now, day) => {
      assert.ok(now.denarii >= 0 && now.foodStock > 0, `day ${day}: ${now.denarii} denarii, ${now.foodStock} food`);
      if (takeEnding(now)) ended = day;
    }
  });
  return { ended, city, seen };
};

test('no answer, or everything as usual, is the city as it always was', () => {
  assert.deepEqual(beginCity(), createGameState());
  assert.deepEqual(beginCity({ scenario: 'port' }), createGameState('port'));
  const { difficulty, ...old } = serializeCity(createGameState());
  assert.equal(restoreCity(old).difficulty, 'usual');
  assert.throws(() => restoreCity({ ...old, difficulty: 'mad' }), /scenario/);
  assert.throws(() => beginCity({ difficulty: 'mad' }), RangeError);
});

test('easy and hard change the start and the tax', () => {
  const [easy, usual, hard] = DIFFICULTY_IDS.map((difficulty) => beginCity({ difficulty }));
  assert.deepEqual([easy, usual, hard].map(({ denarii }) => denarii), [3680, 2450, 1470]);
  const [more, tax, less] = [easy, usual, hard].map((city) => settleCityMonth(city).taxRevenue);
  assert.ok(Math.abs(more / tax - 1.15) < 1e-9 && Math.abs(less / tax - 0.85) < 1e-9);
  assert.deepEqual(restoreCity(serializeCity(hard)), hard);
});

test('hard is slower and never stuck', () => {
  const { city, ended } = playThrough({ scenario: 'frontier', difficulty: 'hard' }, { years: 3.2 });
  assert.ok(ended, `stopped at ${city.goalsMet.at(-1)}`);
});

for (const id of CHALLENGES) {
  test(`${id}: whoever follows the advisor makes it in time, with a badge`, () => {
    for (const every of [15, 30]) {
      const { ended, city, seen } = playThrough({ scenario: id }, { every });
      assert.ok(ended <= SCENARIOS[id].by, `every ${every} days: day ${ended}`);
      assert.ok(ended > SCENARIOS[id].by * 0.75, `too easy: day ${ended}`);
      assert.deepEqual(seen.unbuildableAdvice, []);
      assert.ok(takeBadges({}, city).fresh.includes(id));
      assert.deepEqual(restoreCity(serializeCity(city)), city);
    }
  });
}

test('the days left are counted, and being late only costs the badge', () => {
  const city = beginCity({ scenario: 'drought' });
  assert.equal(challengeDays(city), SCENARIOS.drought.by - 1);
  assert.equal(challengeDays(createGameState()), null);
  city.gameDay = SCENARIOS.drought.by + 5;
  assert.equal(challengeDays(city), -5);
  city.goalsMet.push(SCENARIOS.drought.last);
  assert.ok(takeEnding(city));
  assert.equal(challengeDays(city), null);
  assert.ok(!takeBadges({}, city).fresh.includes('drought'));
});

test('the dry year lasts a year', () => {
  const city = beginCity({ scenario: 'drought' });
  const { produced } = foodPerMonth(city);
  city.gameDay = 361;
  assert.equal(foodPerMonth(city).produced, produced * 2);
});

test('the last mayor leaves one gift', () => {
  const plain = beginCity();
  assert.equal(beginCity({ gift: 'coins' }).denarii, plain.denarii + 500);
  assert.equal(beginCity({ gift: 'grain' }).foodStock, plain.foodStock + 500);
  assert.equal(arrivalRate(beginCity({ gift: 'fame' })), arrivalRate(plain) * 1.25);
});

test('every choice on the start sheet has its words', () => {
  for (const [locale, words] of Object.entries(translations)) {
    for (const [name, ids] of [['difficulty', DIFFICULTY_IDS], ['gift', GIFT_IDS]]) {
      for (const id of ids) assert.ok(words[`${name}_${id}`] && words[`${name}Text_${id}`], `${locale} ${id}`);
    }
    for (const id of CHALLENGES) assert.ok(words[`startGoal_${id}`].includes('{days}') && words[`badgeHow_${id}`].includes(SCENARIOS[id].by), `${locale} ${id}`);
  }
});
