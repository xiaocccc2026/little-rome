import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { GROWTH } from '../src/districts.js';
import { siteArt } from '../src/city-art.js';
import { clearingFor, demolish, planDemolish, thingOn } from '../src/demolish.js';
import { createGameState, populationOf, settleCityMonth, unemploymentRate } from '../src/game-state.js';
import { GOALS, adviceFor, advanceGoals, currentGoal } from '../src/guidance.js';
import { translations } from '../src/i18n.js';
import {
  ORDER_COSTS, ORDER_SPECS, completeProject, isInsideWalls, orderChoices, placeOrder, planAt, planOrder, takenTiles
} from '../src/orders.js';
import { TITLES, cityFacts, advanceTitle, nextRecord, nextTitleAt, takeEnding, titleOf } from '../src/titles.js';
import { playCity } from './play-city.mjs';

const reopened = (city) => restoreCity(serializeCity(city));
const ready = () => {
  const city = createGameState();
  city.denarii = ORDER_COSTS.arch + 100;
  city.stock.marble = ORDER_SPECS.arch.marble + 2;
  return city;
};
const withArch = () => {
  const city = ready();
  placeOrder(city, planOrder(city, 'arch').plan);
  completeProject(city, city.projects[0]);
  return city;
};

// A city half way through year two, as v0.2.63 saved it.
const yearTwo = () => {
  const old = serializeCity(playCity({ years: 1.5 }).city);
  delete old.endingDay;
  delete old.events;
  delete old.built.arch;
  delete old.built.prefecture;
  return restoreCity(old);
};

// Acceptance for #45: the whole first game, on the advisor's word. Which
// home newcomers pick changes how a city grows, so both ways are played.
for (const [name, start, movingIn] of [
  ['a new city', createGameState, 'newest'], ['a new city, oldest homes first', createGameState, 'oldest'],
  ['a save from year two', yearTwo, 'newest'], ['a save from year two, oldest homes first', yearTwo, 'oldest']
]) {
  test(`${name}: the advisor leads to the arch in year four or five, a goal at least every 120 days`, () => {
    const city = start();
    const from = city.gameDay - 1;
    const had = city.goalsMet.length;
    const reached = [];
    let ended = null;
    let poorest = Infinity;
    const { seen } = playCity({
      city, movingIn, years: 5 - from / 360,
      onDay: (now, played) => {
        const day = from + played;
        while (had + reached.length < now.goalsMet.length) reached.push({ id: now.goalsMet[had + reached.length], day });
        poorest = Math.min(poorest, now.denarii);
        const facts = takeEnding(now);
        if (facts) {
          assert.equal(ended, null, 'the ending came twice');
          ended = { day, facts };
        }
      }
    });
    assert.deepEqual(city.goalsMet.map(String).sort(), GOALS.map(({ id }) => id).sort());
    reached.reduce((before, { id, day }) => {
      assert.ok(day - before <= 120, `${id} took ${day - before} days`);
      return day;
    }, from);
    // 50 to 60 minutes at 1x, two seconds a day.
    assert.ok(ended.day >= 1500 && ended.day <= 1800, `the ending came on day ${ended.day}`);
    assert.equal(ended.facts.years, 4);
    assert.ok(ended.facts.people > 1200 && ended.facts.built > 20, JSON.stringify(ended.facts));
    assert.ok(poorest >= 0);
    assert.deepEqual(seen.unbuildableAdvice, []);
    // The marble came by ship because the advisor said so, in good time:
    // once for the arch, and once more for the lighthouse after it (#173).
    // Wheat comes the same way once no field is left (#57).
    assert.deepEqual(seen.trades.filter(({ good }) => good === 'marble').map(({ good, amount }) => [good, amount]), [['marble', 10], ['marble', 10]]);
    // Oil and wine once each, when the first jars are there (#58).
    assert.ok(seen.trades.length <= 5 && new Set(seen.trades.map(({ good }) => good)).size === seen.trades.length - 1);
    advanceTitle(city);
    assert.equal(titleOf(city), 'roman');
    assert.ok(city.population > 1200, 'the city goes on after the ending');
  });
}

test('a full city with people out of work: the advisor offers marble, then saving, never a building that cannot be', () => {
  const city = createGameState();
  city.denarii = 90000;
  city.foodStock = 90000;
  for (const kind of GROWTH) {
    placeOrder(city, planOrder(city, kind).plan);
    completeProject(city, city.projects[0]);
  }
  // Not a free tile inside the walls or out in the fields.
  const taken = takenTiles(city);
  const filled = [];
  for (let x = -40; x <= 60; x += 1) {
    for (let y = -40; y <= 60; y += 1) if (!taken.has(`${x},${y}`)) filled.push([x, y]);
  }
  city.projects.push({ kind: 'housing', x: 0, y: 0, tiles: filled, progress: 0 });
  assert.equal(orderChoices(city, 'arch').length, 0);
  // Enough out of work to be told, too few to pull houses down for.
  for (let some = 1; unemploymentRate(city) <= 0.11; some += 1) {
    city.residences.forEach((home) => { Object.assign(home, { level: 7, capacity: some, residents: some }); });
    city.population = populationOf(city);
  }
  assert.ok(unemploymentRate(city) < 0.14, `${unemploymentRate(city)}`);
  city.goalsMet = GOALS.slice(0, -5).map(({ id }) => id);
  const { key, trade } = adviceFor(city);
  assert.deepEqual([key, trade], ['cityFullMarble', { good: 'marble', amount: 10 }]);
  city.stock.marble = 30;
  city.denarii = 1000;
  const save = adviceFor(city);
  assert.deepEqual([save.key, save.order, save.params.left], ['cityFullSave', null, ORDER_COSTS.arch - 1000]);
});

test('titles go by people alone, and nobody loses one', () => {
  const city = createGameState();
  assert.deepEqual([titleOf(city), nextTitleAt(city)], ['hamlet', 500]);
  const seen = [];
  for (const people of [499, 500, 700, 1000, 1149, 1150, 1400]) {
    city.population = people;
    const title = advanceTitle(city);
    if (title) seen.push([title, people]);
  }
  assert.deepEqual(seen, [['village', 500], ['town', 1000], ['roman', 1150]]);
  assert.deepEqual(seen.map(([title]) => title), TITLES.slice(1));
  city.population = 300;
  assert.equal(advanceTitle(city), null);
  assert.deepEqual([titleOf(city), nextTitleAt(city)], ['roman', null]);
  // Every number has its words.
  for (const words of Object.values(translations)) assert.ok(words.goal_people500 && words.goal_people1000 && words.goal_people1150);
});

for (const [name, years] of [['day 400', 400 / 360], ['day 700', 700 / 360]]) {
  test(`an old city from ${name} without a well: the advisor still gets it a well, and the arch stands in a Roman city`, () => {
    const old = serializeCity(playCity({ years }).city);
    old.buildings = old.buildings.filter(({ kind }) => kind !== 'well');
    old.goalsMet = old.goalsMet.slice(0, old.goalsMet.indexOf('firstWell'));
    old.built.well = 0;
    for (const key of ['endingDay', 'mostPeople']) delete old[key];
    const city = restoreCity(old);
    let well = null;
    let ended = null;
    const start = city.gameDay;
    playCity({
      city, years: 4.5,
      onDay: (now, day) => {
        advanceTitle(now);
        if (well === null && now.built.well > 0) well = day;
        if (ended === null && takeEnding(now)) ended = { day: start + day, title: titleOf(now), goals: currentGoal(now) };
      }
    });
    assert.ok(well !== null && well <= 90, `a well after ${well} days`);
    assert.ok(ended, `no arch; the goal is ${currentGoal(city)?.id}`);
    assert.equal(ended.title, 'roman');
  });
}

test('the arch costs money and marble; what is missing is named', () => {
  const city = ready();
  const { plan } = planOrder(city, 'arch');
  assert.equal(plan.tiles.length, 9);
  assert.ok(plan.tiles.every((tile) => isInsideWalls(city, ...tile)));
  city.stock.marble = 12;
  assert.deepEqual(planOrder(city, 'arch'), { reason: 'noMarble', cost: ORDER_COSTS.arch, marble: 30, have: 12 });
  assert.equal(planAt(city, 'arch', plan.x, plan.y).reason, 'noMarble');
  assert.equal(placeOrder(city, plan).reason, 'noMarble');
  assert.equal(city.projects.length, 0);
  city.stock.marble = 32;
  city.harbour.orders.marble = { on: true, amount: 10 };
  placeOrder(city, plan);
  assert.deepEqual([city.denarii, city.stock.marble], [100, 2]);
  assert.equal(city.harbour.orders.marble.on, false, 'nothing else needs marble');
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([3, 3], progress)), ['arch-site-1', 'arch-site-2', 'arch-site-3']);
});

test('a called-off site gives back money and marble; the arch itself stays, and there is one', () => {
  const city = ready();
  const before = [city.denarii, city.stock.marble];
  const { project } = placeOrder(city, planOrder(city, 'arch').plan);
  city.denarii = 50000;
  city.stock.marble = 40;
  assert.equal(planOrder(city, 'arch').reason, 'onlyOne');
  [city.denarii, city.stock.marble] = [before[0] - ORDER_COSTS.arch, before[1] - 30];
  const saved = reopened(city); // the marble in it survives a save
  demolish(saved, [thingOn(saved, project.x, project.y)]);
  assert.deepEqual([saved.denarii, saved.stock.marble], before);

  completeProject(city, project);
  const arch = [thingOn(city, project.x, project.y)];
  assert.equal(planDemolish(city, arch).reason, 'forever');
  demolish(city, arch);
  assert.equal(city.built.arch, 1);
  city.denarii = 50000;
  city.stock.marble = 40;
  assert.equal(planOrder(city, 'arch').reason, 'onlyOne');
});

test('the ending comes once: not again after a save, and the city goes on', () => {
  const city = withArch();
  city.gameDay = 1531;
  assert.deepEqual(takeEnding(city), { years: 4, months: 3, people: city.population, built: 1 });
  assert.equal(takeEnding(city), null);
  const loaded = reopened(city);
  assert.equal(loaded.endingDay, 1531);
  assert.equal(takeEnding(loaded), null);
  assert.deepEqual(loaded, reopened(loaded));
  // It still earns, builds and names a next record.
  const money = loaded.denarii;
  settleCityMonth(loaded);
  assert.notEqual(loaded.denarii, money);
  loaded.denarii += 100;
  assert.ok(placeOrder(loaded, planOrder(loaded, 'housing').plan).project);
  loaded.population = 1480;
  assert.deepEqual(nextRecord(loaded), { now: 1480, target: 1500 });
  loaded.population = 1500;
  assert.equal(nextRecord(loaded).target, 1750);
  assert.equal(nextRecord(createGameState()), null);
  const bad = serializeCity(city);
  bad.endingDay = 'soon';
  assert.throws(() => restoreCity(bad), /ending/);
});

test('an old city gets its titles on loading, with nothing left to celebrate', () => {
  const old = serializeCity(createGameState());
  old.residences.forEach((home) => { home.level = 7; home.residents = 26; });
  Object.assign(old.built, { housing: 3, farm: 2, 'vegetable-farm': 1, school: 2, bathhouse: 1, library: 2, well: 1 });
  Object.assign(old, { gameDay: 1100, elapsedGameSeconds: 2198, denarii: 12000 });
  // As v0.2.63 wrote it.
  old.goalsMet = ['firstHouse', 'people250', 'firstWell', 'firstFarm', 'theaterStaff', 'firstWinter', 'people500',
    'firstSchool', 'firstBathhouse', 'people750', 'firstLibrary', 'vegetableFarm', 'people1000', 'secondSchool'];
  delete old.endingDay;
  delete old.mostPeople;
  delete old.built.arch;
  const city = restoreCity(old);
  assert.equal(city.population, populationOf(city));
  assert.ok(['town', 'roman'].includes(titleOf(city)));
  assert.deepEqual(advanceGoals(city), []);
  assert.equal(currentGoal(city).id, 'north');
  assert.equal(city.endingDay, null);
  // People who have left since do not send it back to "400 people".
  old.goalsMet.push('people1250', 'secondLibrary', 'people1500', 'north');
  old.residences.forEach((home) => { home.residents = 5; });
  assert.equal(titleOf(restoreCity(old)), 'roman');
  assert.equal(currentGoal(restoreCity(old)).id, 'money12500');
});

test('the advisor asks for marble, then waits, then says where the arch goes', () => {
  const city = ready();
  city.foodStock = 4000;
  city.goalsMet = GOALS.slice(0, -3).map(({ id }) => id);
  city.stock.marble = 4;
  const { key, params, trade } = adviceFor(city);
  assert.deepEqual([key, params, trade], ['buyMarble', { left: 26, amount: 10 }, { good: 'marble', amount: 10 }]);
  city.harbour.orders.marble = { on: true, amount: 10 };
  assert.notEqual(adviceFor(city).key, 'buyMarble');
  city.stock.marble = 30;
  advanceGoals(city);
  const ask = adviceFor(city);
  assert.deepEqual([ask.key, ask.order], ['archReady', 'arch']);
  assert.ok(planOrder(city, ask.order, ask.turn).plan);
});

test('no room for the arch: the advisor names what to clear, and clearing it makes room', () => {
  for (const kinds of [['housing'], ['library', 'school', 'well', 'housing']]) {
    const city = ready();
    city.denarii = 90000;
    city.foodStock = 4000;
    for (const kind of kinds) {
      for (let next = planOrder(city, kind); next.plan; next = planOrder(city, kind)) {
        placeOrder(city, next.plan);
        completeProject(city, city.projects[0]);
      }
    }
    assert.equal(orderChoices(city, 'arch').length, 0);
    city.goalsMet = GOALS.slice(0, -1).map(({ id }) => id);
    const things = clearingFor(city, 'arch');
    assert.ok(things.length > 0);
    const advice = adviceFor(city);
    assert.ok(['needClearing', 'needClearingMixed'].includes(advice.key) || advice.order === 'road', advice.key);
    assert.equal(demolish(city, things).reason, undefined);
    assert.ok(planOrder(city, 'arch').plan);
  }
});

test('while few big plots are left, the advisor keeps one free for the arch', () => {
  playCity({
    years: 4,
    onDay: (city, day) => {
      if (day % 30 === 0 && !city.built.arch && !city.projects.some(({ kind }) => kind === 'arch')) {
        assert.ok(orderChoices(city, 'arch').length > 0, `no plot for the arch on day ${day}`);
      }
    }
  });
});

test('every goal, title and piece of advice has words in all three languages', () => {
  const keys = [
    ...GOALS.map(({ id }) => `goal_${id}`), ...TITLES.map((title) => `title_${title}`),
    ...['cityFull', 'cityFullMarble', 'cityFullSave', 'needClearingMixed', 'buyMarble', 'marbleComing', 'saveForArch', 'archReady', 'archRising', 'archNoPlace'].map((key) => `advice_${key}`)
  ];
  for (const [locale, words] of Object.entries(translations)) {
    for (const key of keys) assert.ok(words[key], `${locale}.${key}`);
  }
  assert.equal(cityFacts(createGameState()).years, 0);
});
