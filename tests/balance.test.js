import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCH_MARBLE, ARRIVALS, COSTS, SHIP, START, WORK } from '../src/balance.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { arrivalRate } from '../src/events.js';
import { welcome } from '../src/city-rating.js';
import { createGameState, unemploymentRate } from '../src/game-state.js';
import { ORDER_COSTS, ORDER_KINDS } from '../src/orders.js';
import { minuteOf, playthrough } from '../tools/playthrough.mjs';
import { playCity } from './play-city.mjs';

// The four aims of #57 for someone who follows the advisor.
test('on the advisor\'s word: a goal in a minute, the arch in 50 to 60, always something to do, money and work in bounds', () => {
  const report = playthrough('advisor', { years: 5 });
  assert.ok(minuteOf(report.goals[0].day) <= 1, `first goal after ${minuteOf(report.goals[0].day)} minutes`);
  assert.ok(minuteOf(report.ending) >= 50 && minuteOf(report.ending) <= 60, `arch after ${minuteOf(report.ending)} minutes`);
  assert.ok(minuteOf(report.idle) <= 3, `${minuteOf(report.idle)} minutes with nothing to do, day ${report.idleAt}`);
  assert.ok(report.richMonths < 6 && report.leastMoney >= 0);
  assert.ok(report.mostUnemployed <= 0.2, `${report.mostUnemployed}`);
  assert.equal(report.hungryDays, 0);
  assert.equal(report.badAdvice, 0);
});

test('one order every two months: slower, never stuck, and the arch still comes', () => {
  const report = playthrough('lazy', { look: false });
  assert.ok(report.ending !== null, `stopped at ${report.goals.at(-1).goal}`);
  assert.ok(report.leastMoney >= 0);
  assert.equal(report.hungryDays, 0);
});

test('a city built at random can still be saved by the advisor', () => {
  const report = playthrough('wild', { look: false });
  assert.ok(report.last.unemployment <= 0.2, `${report.last.unemployment}`);
  assert.ok(report.city.foodStock > 0 && report.city.denarii >= 0);
  const [before, after] = [report.goals.filter(({ day }) => day <= 4 * 360).length, report.goals.length];
  assert.ok(after >= before + 5, `${before} goals before, ${after} after`);
});

test('the last free plot goes to the goal, not to two years of paving', () => {
  // Both cities had one plot left, kept for the arch: neither the school nor
  // a house was ever built, with twenty thousand in the treasury.
  for (const seed of [3, 6]) {
    const { goals, badAdvice } = playthrough('wild', { look: false, seed, years: 6 });
    const met = goals.map(({ goal }) => goal);
    assert.ok(met.includes('firstSchool') && met.includes('firstBathhouse'), `${seed}: stopped at ${met.at(-1)}`);
    assert.equal(badAdvice, 0);
  }
});

test('few newcomers come to a city without work, and the pace comes back', () => {
  const city = createGameState();
  assert.equal(arrivalRate(city), welcome(city));
  city.population = 900; // no work for many, and it eats 450 while growing 160 (#179)
  assert.ok(unemploymentRate(city) > ARRIVALS.crowded);
  assert.equal(arrivalRate(city), welcome(city) * 0.5 * 160 / 450);
  city.population = 186;
  assert.equal(arrivalRate(city), welcome(city));
});

test('no field left and none in reach: the advisor sends to the ship for wheat, once', () => {
  // Paid cards and two districts: this city runs out of farmland.
  const { city, seen } = playCity({ years: 6, answer: (card) => card.options[0].id });
  assert.equal(seen.trades.filter(({ good }) => good === 'wheat').length, 1);
  assert.ok(city.foodStock > 0);
});

test('every order has a price and an effort in one place, and a new city starts from it', () => {
  for (const kind of ORDER_KINDS) {
    assert.ok(Number.isFinite(ORDER_COSTS[kind]) && WORK[kind] > 0, kind);
    if (kind in COSTS) assert.equal(ORDER_COSTS[kind], COSTS[kind]);
  }
  const { denarii, foodStock, taxRatePercent } = createGameState();
  assert.deepEqual({ denarii, food: foodStock, taxRatePercent }, { ...START });
  assert.ok(ARCH_MARBLE % SHIP.marble.quota === 0);
});

test('a save from before the goals changed places keeps what it reached', () => {
  const { city } = playCity({ years: 1 });
  const old = serializeCity(city);
  old.goalsMet = ['firstHouse', 'people250', 'firstWell', 'firstFarm', 'theaterStaff', 'firstSchool'];
  const again = restoreCity(old);
  for (const id of old.goalsMet) assert.ok(again.goalsMet.includes(id));
  playCity({ city: again, years: 1 });
  assert.ok(again.goalsMet.includes('fineHomes'));
});
