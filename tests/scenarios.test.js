import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { newWalls } from '../src/districts.js';
import { createGameState } from '../src/game-state.js';
import { GOALS, adviceFor, goalsOf } from '../src/guidance.js';
import { shipAt, shipsAt, soldInYear } from '../src/harbour.js';
import { translations, unwalled } from '../src/i18n.js';
import { completeProject, orderChoices, placeOrder, planAt, planOrder } from '../src/orders.js';
import { SCENARIOS, SCENARIO_IDS, hasWall, hasWon } from '../src/scenarios.js';
import { takeEnding } from '../src/titles.js';
import { playCity } from './play-city.mjs';

test('the first start is the city as it always was', () => {
  const city = createGameState();
  assert.equal(city.scenario, 'road');
  assert.deepEqual(city, createGameState('road'));
  assert.deepEqual([city.denarii, city.population, city.foodStock > 0, city.walls.length > 0], [2450, 186, true, true]);
  assert.ok(city.buildings.some(({ kind }) => kind === 'theater'));
  assert.equal(goalsOf(city), GOALS);
  assert.equal('sales' in city.harbour, false);
  assert.throws(() => createGameState('moon'), RangeError);
});

test('a save from before the starts is the first start; an unknown start is refused', () => {
  const old = serializeCity(createGameState());
  delete old.scenario;
  delete old.built['city-wall'];
  assert.deepEqual(restoreCity(old), createGameState());
  assert.throws(() => restoreCity({ ...old, scenario: 'moon' }), /scenario/);
});

test('each start keeps what it is through a save', () => {
  for (const id of SCENARIO_IDS) {
    const { city } = playCity({ city: createGameState(id), years: 0.5 });
    assert.deepEqual(restoreCity(JSON.parse(JSON.stringify(serializeCity(city)))), city, id);
  }
  const port = serializeCity(createGameState('port'));
  port.harbour.sales = [{ day: 3, amount: -4 }];
  assert.throws(() => restoreCity(port), /harbour/);
});

test('the port: one field, two ships half a month apart', () => {
  const city = createGameState('port');
  city.denarii = 9000;
  assert.equal(planOrder(city, 'farm').reason, 'noField');
  assert.equal(planOrder(city, 'vegetable-farm').reason, 'noField');
  const docked = new Set();
  let times = 0;
  let before = [];
  for (let day = 0; day <= 360; day += 1) {
    city.elapsedGameSeconds = day * 2;
    const now = shipsAt(city).map(({ phase }) => phase);
    now.forEach((phase, index) => {
      if (phase === 'docked') docked.add(index);
      if (phase === 'docked' && before[index] !== 'docked') times += 1;
    });
    assert.ok(now.filter((phase) => phase === 'docked').length < 2, 'one berth');
    if (now.includes('docked')) assert.equal(shipAt(city).phase, 'docked');
    before = now;
  }
  assert.deepEqual([docked.size, times], [2, 24]);
  city.harbour.sales = [{ day: 0, amount: 50 }, { day: 200, amount: 7 }, { day: 361, amount: 5 }];
  city.gameDay = 361;
  assert.equal(soldInYear(city), 12);
});

test('the frontier: no wall, no theater, and a wall of its own with gates on its roads', () => {
  const city = createGameState('frontier');
  assert.deepEqual([city.population, city.denarii, city.walls.length, hasWall(city)], [60, 800, 0, false]);
  assert.equal(city.residences.reduce((sum, { residents }) => sum + residents, 0), 60);
  assert.equal(city.buildings.some(({ kind }) => kind === 'theater'), false);
  city.denarii = 9000;
  assert.equal(planOrder(city, 'district-north').reason, 'needsWall');
  // Nothing may be built where the wall will stand.
  const ring = newWalls('city-wall');
  assert.ok(ring.length > 60);
  for (const { x, y } of ring) assert.ok(!planAt(city, 'well', x, y).plan);
  placeOrder(city, planOrder(city, 'city-wall').plan);
  assert.equal(restoreCity(serializeCity(city)).projects.length, 1);
  completeProject(city, city.projects[0]);
  assert.equal(hasWall(city), true);
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  for (const wall of city.walls) if (roads.has(`${wall.x},${wall.y}`)) assert.match(wall.kind, /^wall-gate/);
  assert.deepEqual(restoreCity(serializeCity(city)), city);
  assert.equal(planOrder(city, 'city-wall').reason, 'onlyOne');
  assert.ok(orderChoices(city, 'district-north').length);
});

// The advisor alone must be enough, whichever homes fill up first.
for (const [id, days] of [['port', [840, 1080]], ['frontier', [720, 1000]]]) {
  for (const movingIn of ['newest', 'oldest']) {
    test(`${id}, ${movingIn} homes first: the advisor leads to the last goal, few are out of work`, () => {
      const reached = [];
      let ended = null;
      const { city, seen } = playCity({
        city: createGameState(id), movingIn, years: 3.2,
        onDay: (now, day) => {
          while (reached.length < now.goalsMet.length) reached.push(day);
          assert.ok(now.denarii >= 0 && now.foodStock > 0);
          if (takeEnding(now)) {
            assert.equal(ended, null, 'the ending came twice');
            ended = day;
          }
        }
      });
      assert.ok(hasWon(city));
      assert.ok(ended >= days[0] && ended <= days[1], `the ending came on day ${ended}`);
      assert.deepEqual([...city.goalsMet].sort(), [...SCENARIOS[id].goals].sort());
      reached.reduce((before, day) => {
        assert.ok(day - before <= 200, `${day - before} days without a goal`);
        return day;
      }, 0);
      assert.ok(seen.maxUnemployment <= 0.2, `${seen.maxUnemployment} out of work`);
      assert.deepEqual(seen.unbuildableAdvice, []);
      // The game goes on afterwards, and never asks for the arch's marble.
      assert.notEqual(adviceFor(city).trade?.good, 'marble');
    });
  }
}

test('the other starts have their words and pictures, and an unwalled village no inside', () => {
  const extra = ['shipFood', 'sellGoods', 'moreToSell', 'saveForWall', 'sellingOn'].map((key) => `advice_${key}`);
  for (const [locale, words] of Object.entries(translations)) {
    for (const id of SCENARIO_IDS) {
      for (const key of ['start', 'startText', 'startGoal', 'titleTop', 'endingTitle']) assert.ok(words[`${key}_${id}`], `${key}_${id}`);
      for (const goal of goalsOf(createGameState(id))) assert.ok(words[`goal_${goal.id}`], goal.id);
    }
    for (const key of [...extra, 'startTitle', 'startLocked', 'noField', 'spot_noField', 'spot_needsWall', 'spot_wallLine', 'districtNeedsWall', 'wallOffer', 'adviceSell']) assert.ok(words[key], key);
    assert.doesNotMatch(unwalled(locale, words.spot_inside), /walls|城牆|城壁/);
  }
  const credits = readFileSync(new URL('../assets/CREDITS.md', import.meta.url), 'utf8');
  for (const id of SCENARIO_IDS) assert.ok(credits.includes(`ui/opening-${id}.png`), id);
});
