// While the city waits for a winter, for money or for a year of sales,
// there is always something to do (#110). Days: 30 are a minute at 1x.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { restoreCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { adviceFor, currentGoal, goalsOf } from '../src/guidance.js';
import { translations } from '../src/i18n.js';
import { completeProject, placeOrder, planOrder } from '../src/orders.js';
import { SCENARIOS, SCENARIO_IDS, hasWon } from '../src/scenarios.js';
import { playthrough } from '../tools/playthrough.mjs';
import { playCity } from './play-city.mjs';

const MINUTE = 30;
// Minutes until the ending before #110, and years enough to get there.
for (const [scenario, ending, years] of [['road', 56.1, 4.9], ['port', 30.7, 2.8], ['frontier', 26.6, 2.4]]) {
  test(`${scenario}: two minutes at most with nothing to do, a goal every three and a half`, () => {
    const report = playthrough('advisor', { scenario, years });
    assert.ok(report.ending !== null, `stopped at ${report.goals.at(-1).goal}`);
    assert.ok(Math.abs(report.ending - ending * MINUTE) <= 3 * MINUTE, `the ending came on day ${report.ending}`);
    assert.ok(report.idle <= 2 * MINUTE, `${report.idle} days idle until day ${report.idleAt}`);
    assert.ok(report.gap <= 3.5 * MINUTE, `${report.gap} days before ${report.gapBefore}`);
    assert.ok(report.mostUnemployed <= 0.2, `${report.mostUnemployed} out of work`);
    assert.ok(report.leastMoney >= 0, `${report.leastMoney} denarii`);
    assert.equal(report.hungryDays, 0);
    assert.equal(report.badAdvice, 0);
  });
}

// Cities of day 540, saved by the game before #110 (gzip, base64).
const OLD = JSON.parse(readFileSync(new URL('./fixtures/before-waiting-goals.json', import.meta.url), 'utf8'));
for (const id of Object.keys(OLD)) {
  test(`${id}: a city saved with the old goals keeps them and goes on from there`, () => {
    const saved = JSON.parse(gunzipSync(Buffer.from(OLD[id], 'base64')));
    const city = restoreCity(saved);
    assert.deepEqual(city.goalsMet, saved.goalsMet);
    const ids = goalsOf(city).map((goal) => goal.id);
    for (const goal of saved.goalsMet) assert.ok(ids.includes(goal), `${goal} is gone`);
    // Never back to a goal that came in later than the city got.
    const furthest = Math.max(...saved.goalsMet.map((goal) => ids.indexOf(goal)));
    const now = currentGoal(city).id;
    assert.ok(ids.indexOf(now) > furthest || !SCENARIOS[id].added?.includes(now), now);
    assert.ok(ids.indexOf(now) >= furthest - 2, `back to ${now}`);
    if (id === 'road') return;
    playCity({ city, years: 1.2 });
    assert.ok(hasWon(city), `stopped at ${currentGoal(city)?.id}`);
    assert.deepEqual(city.goalsMet.slice(0, saved.goalsMet.length), saved.goalsMet);
  });
}

test('a city that had won keeps its ending: no later goal comes back', () => {
  for (const [id, before] of [['port', ['people1150', 'sold1100']], ['frontier', ['people800', 'cityWall']]]) {
    const city = createGameState(id);
    const { goals, added } = SCENARIOS[id];
    city.goalsMet = goals.filter((goal) => !added.includes(goal));
    assert.deepEqual(city.goalsMet.slice(-2), before);
    assert.equal(currentGoal(city), null);
  }
});

test('the wall counts as begun once it is paid for, and still once it stands', () => {
  const city = createGameState('frontier');
  const upTo = SCENARIOS.frontier.goals.indexOf('wallBegun');
  city.goalsMet = SCENARIOS.frontier.goals.slice(0, upTo);
  assert.equal(currentGoal(city).order, 'city-wall');
  const reached = () => currentGoal(city).progress(city)[0];
  assert.equal(reached(), 0);
  city.denarii = 9000;
  placeOrder(city, planOrder(city, 'city-wall').plan);
  assert.equal(reached(), 1);
  completeProject(city, city.projects[0]);
  assert.equal(reached(), 1);
});

test('waiting for good homes, the advisor counts them', () => {
  const city = restoreCity(JSON.parse(gunzipSync(Buffer.from(OLD.port, 'base64'))));
  const { goals } = SCENARIOS.port;
  city.goalsMet = goals.slice(0, goals.indexOf('grandHomes'));
  city.residences.forEach((home) => { home.level = Math.min(home.level, 5); });
  const said = new Set();
  playCity({ city, years: 0.3, onDay: (now) => { if (currentGoal(now)?.id === 'grandHomes') said.add(adviceFor(now).key); } });
  assert.ok(said.has('homesRising'), [...said].join(' '));
  for (const words of Object.values(translations)) assert.match(words.advice_homesRising, /\{count\}.*\{target\}|\{target\}.*\{count\}/);
});
