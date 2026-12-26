import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { startChronicle, writeIssue } from '../src/chronicle.js';
import { advanceEvents, cardOf } from '../src/events.js';
import { createGameState } from '../src/game-state.js';
import { SCENARIOS } from '../src/scenarios.js';
import { STEPS, advanceTutorial, currentStep, newTutorial, openingTutorial } from '../src/tutorial.js';
import { playCity } from './play-city.mjs';

// The first ten minutes (#164), measured the way tools/playthrough.mjs
// measures: follow the advisor, one order every 15 days, at 1x where a
// day is two seconds. Ten minutes is 300 days; 90 seconds is 45 days.

test('the road starts small; the other starts are as they were', () => {
  const road = createGameState('road');
  assert.equal(road.population, SCENARIOS.road.residents);
  assert.ok(Math.abs(road.population - 60) <= 5, `${road.population} people`);
  // Level 1 in the state is level 2 on the screen.
  assert.ok(road.residences.every((home) => home.level <= SCENARIOS.road.maxHouseLevel));
  assert.equal(Math.max(...road.residences.map((home) => home.level)), 1);
  assert.equal(road.opening, 'firstTen');
  const port = createGameState('port');
  assert.deepEqual([port.population, port.opening], [186, null]);
  assert.ok(Math.max(...port.residences.map((home) => home.level)) > 1, 'the port keeps its fine homes');
  const frontier = createGameState('frontier');
  assert.deepEqual([frontier.population, frontier.opening, frontier.walls.length], [60, null, 0]);
});

// One advisor run, noting every first thing the player is shown: a goal
// reached, a tutorial step, a kind of building finished for the first
// time, a card, the first ship trade, the market opening, a home reaching
// a level none had reached. Monthly repeats (the paper, the ship) do not
// count; only firsts do.
function firstTenMinutes() {
  const city = createGameState('road');
  startChronicle(city, 1); // main.js does this; playCity does not write the paper
  let tutorial = newTutorial(city);
  const shown = [];
  const cards = [];
  let goals = 0;
  let built = { ...city.built };
  let cardKey = null;
  let paidMonth = city.harbour.paidMonth;
  let marketOpen = false;
  let finest = Math.max(...city.residences.map((home) => home.level));
  playCity({
    city, years: 1,
    onDay(now, day) {
      if (day % 30 === 0) writeIssue(now); // as main.js does each month
      // The sky (#70): 180s of day, 6s of dusk, 45s of night, 6s of dawn.
      // The night step only counts a night around or after the festival,
      // as the screen does (src/tutorial-view.js).
      const sky = (day * 2) % 237;
      const happened = {
        night: ['festival', 'night'].includes(currentStep(tutorial)) && sky >= 186 && sky <= 231,
        festival: now.events.card?.type === 'festival'
      };
      const before = tutorial.done.length;
      tutorial = advanceTutorial(tutorial, now, happened);
      for (let i = before; i < tutorial.done.length; i += 1) shown.push([day, `tutorial ${tutorial.done[i]}`]);
      while (goals < now.goalsMet.length) { shown.push([day, `goal ${now.goalsMet[goals]}`]); goals += 1; }
      for (const [kind, count] of Object.entries(now.built)) {
        if (count > 0 && !built[kind]) shown.push([day, `first ${kind}`]);
      }
      built = { ...now.built };
      const card = cardOf(now);
      const key = card ? `${card.type}:${card.id ?? ''}:${card.until}` : null;
      if (key && key !== cardKey) { shown.push([day, `card ${card.type}`]); cards.push({ day, type: card.type, person: card.person }); }
      cardKey = key;
      if (paidMonth < 0 && now.harbour.paidMonth >= 0) shown.push([day, 'first ship trade']);
      paidMonth = now.harbour.paidMonth;
      const market = now.buildings.find((building) => building.kind === 'market')?.complete;
      if (market && !marketOpen) shown.push([day, 'market opens']);
      marketOpen = market;
      const level = Math.max(...now.residences.filter((home) => home.residents > 0).map((home) => home.level));
      if (level > finest) { shown.push([day, `first level ${level + 1} home`]); finest = level; }
    }
  });
  return { city, tutorial, shown: shown.filter(([day]) => day <= 300), cards };
}

test('the first ten minutes: never 90 seconds without something new', () => {
  const { shown } = firstTenMinutes();
  const days = [0, ...new Set(shown.map(([day]) => day)), 300];
  const gaps = days.slice(1).map((day, i) => [day - days[i], days[i], day]);
  const [worst, from, to] = gaps.sort((a, b) => b[0] - a[0])[0];
  assert.ok(worst <= 45, `${worst * 2} seconds with nothing new, day ${from} to ${to}:\n`
    + shown.map(([day, what]) => `day ${day} (${(day * 2 / 60).toFixed(1)} min) ${what}`).join('\n'));
});

test('the first three minutes: at most one card to answer, and no festival before the petition', () => {
  const { cards, tutorial } = firstTenMinutes();
  assert.ok(cards.filter(({ day }) => day <= 90).length <= 1,
    `cards in three minutes: ${JSON.stringify(cards.filter(({ day }) => day <= 90))}`);
  const petition = cards.find(({ type }) => type === 'petition');
  const festival = cards.find(({ type }) => type === 'festival');
  assert.ok(petition && festival && petition.day < festival.day,
    `petition day ${petition?.day}, festival day ${festival?.day}`);
  // The first person to come asking is the first named family (#164).
  assert.equal(petition.person, 0);
  assert.deepEqual(tutorial.done, STEPS, 'the steps all happen, in order');
  assert.equal(tutorial.status, 'done');
});

test('a festival card waits for the first petition in a new city, not in an old one', () => {
  const goTo = (city, day) => { city.gameDay = day; return advanceEvents(city); };
  const fresh = createGameState('road');
  for (const day of [20, 50, 90]) { goTo(fresh, day); assert.equal(cardOf(fresh), null, `day ${day}`); }
  const old = createGameState('road');
  old.opening = null;
  goTo(old, 20);
  assert.equal(cardOf(old)?.type, 'festival', 'an old city is asked as always');
});

test('an old save comes back as an old city, and never sees the opening again', () => {
  const saved = serializeCity(createGameState('road'));
  // As v0.3.3 saved it: no opening, 186 people in fine homes.
  delete saved.opening;
  saved.residences.forEach((home, i) => { home.level = i % 6; home.residents = i < 9 ? 21 : 0; home.capacity = 52; });
  saved.residences[0].residents = 18; // 186 in all
  const back = restoreCity(JSON.parse(JSON.stringify(saved)));
  assert.equal(back.opening, null);
  assert.equal(back.population, 186);
  assert.equal(Math.max(...back.residences.map((home) => home.level)), 5, 'its homes are untouched');
  // The new opening survives a save of its own.
  const fresh = restoreCity(JSON.parse(JSON.stringify(serializeCity(createGameState('road')))));
  assert.deepEqual([fresh.opening, fresh.population], ['firstTen', 60]);
  assert.throws(() => restoreCity({ ...serializeCity(createGameState()), opening: 'moon' }), /opening/);
  // A tutorial finished or skipped in the old version stays finished.
  for (const status of ['done', 'skipped']) {
    const kept = { status, done: ['advisor', 'house', 'spot', 'look', 'speed'], speed: 1 };
    assert.equal(currentStep(openingTutorial({ kept, isNew: false, city: back })), null, status);
  }
  // One left halfway keeps the house it already built, nothing else.
  const half = { status: 'on', done: ['advisor', 'house'], speed: 1 };
  const resumed = openingTutorial({ kept: half, isNew: false, city: back });
  assert.deepEqual(resumed.done, ['house']);
  assert.equal(currentStep(resumed), 'well');
});
