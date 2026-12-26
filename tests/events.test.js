import test from 'node:test';
import assert from 'node:assert/strict';
import { welcome } from '../src/city-rating.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import {
  FESTIVAL_NOTICE, advanceEvents, answerCard, arrivalRate, cardOf, clockSpeed, festivalOn, fireRisks, growSteps, isCold
} from '../src/events.js';
import { siteArtToday } from '../src/events-view.js';
import { SECONDS_PER_DAY, createGameState } from '../src/game-state.js';
import { growHouses, growthStep, homeNeeds } from '../src/housing.js';
import { FESTIVALS, SEASONS, dateOf, festivalStart, getActiveFestival } from '../src/season.js';
import { isServing } from '../src/services.js';
import { playCity } from './play-city.mjs';

const withSeed = (seed) => {
  const city = createGameState();
  city.opening = null; // the calendar as an old city sees it; #164 has its own test
  city.events.seed = seed;
  return city;
};
// A city from before the new opening (#164), asked about every festival.
const oldCity = () => Object.assign(createGameState(), { opening: null });
const goTo = (city, day) => {
  city.gameDay = day;
  return advanceEvents(city);
};
const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
// The day in year `year` on which the card before a festival opens.
const cardDay = (id, year = 1) =>
  (year - 1) * 360 + festivalStart(FESTIVALS.find((festival) => festival.id === id)) - FESTIVAL_NOTICE + 1;

// A city that stands still, only its days pass: what happens when.
function fiveYears(seed) {
  const city = withSeed(seed);
  const happened = [];
  for (let day = 2; day <= 5 * 360; day += 1) {
    const news = goTo(city, day);
    const fire = news.some(({ type }) => type === 'fire');
    if (fire || news.some(({ type }) => type === 'card')) happened.push({ day, fire });
  }
  return happened;
}

test('one calendar: the date, the season and the festivals agree on 30-day months', () => {
  assert.deepEqual(dateOf(1), { year: 1, yearDay: 0, month: 1, day: 1, season: 'spring' });
  assert.deepEqual(dateOf(360 + 271), { year: 2, yearDay: 270, month: 10, day: 1, season: 'winter' });
  for (let day = 1; day <= 360; day += 1) assert.equal(dateOf(day).season, SEASONS[Math.floor((day - 1) / 90)]);
  for (const festival of FESTIVALS) {
    const { month, day } = dateOf(festivalStart(festival) + 1);
    assert.equal(getActiveFestival(month, day).id, festival.id);
  }
});

test('five years with fixed dice: no fire in year one, one a season at most, 30 days between any two events', () => {
  let fires = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const happened = fiveYears(seed);
    assert.deepEqual(happened, fiveYears(seed), 'the same dice give the same five years');
    happened.slice(1).forEach(({ day }, index) => {
      assert.ok(day - happened[index].day >= 30, `seed ${seed}: days ${happened[index].day} and ${day}`);
    });
    const burnt = happened.filter(({ fire }) => fire).map(({ day }) => day);
    assert.ok(burnt.every((day) => day > 360), `seed ${seed} burnt in year one`);
    const seasons = burnt.map((day) => Math.floor((day - 1) / 90));
    assert.equal(new Set(seasons).size, seasons.length);
    fires += burnt.length;
  }
  // Two chances a year for four years. Nobody here digs a well.
  assert.ok(fires / 40 >= 5 && fires / 40 <= 8, `${fires / 40} fires in five years`);
});

test('ignoring every card for three years: never in debt, unemployment 20% at most, no fine', () => {
  for (const seed of [1, 2, 3]) {
    let poorest = Infinity;
    const { city, seen } = playCity({
      city: withSeed(seed), years: 3, answer: () => null, onDay: ({ denarii }) => { poorest = Math.min(poorest, denarii); }
    });
    assert.ok(poorest >= 0, `the treasury fell to ${poorest}`);
    assert.ok(seen.maxUnemployment <= 0.2, `unemployment peaked at ${seen.maxUnemployment}`);
    assert.equal(city.events.day, city.gameDay);
  }
});

test('an ignored card takes the free answer and costs nothing', () => {
  const city = oldCity();
  goTo(city, cardDay('floralia'));
  assert.equal(cardOf(city).options.at(-1).cost, 0);
  goTo(city, cardDay('floralia') + FESTIVAL_NOTICE);
  assert.equal(cardOf(city), null);
  assert.equal(festivalOn(city), null);
  assert.equal(city.denarii, createGameState().denarii);
});

test('a festival is paid once and saving halfway changes nothing', () => {
  const city = oldCity();
  const { denarii } = city;
  goTo(city, cardDay('floralia'));
  const [{ id, cost }] = cardOf(city).options;
  const answered = reopened(city);
  answerCard(answered, id);
  assert.equal(answered.denarii, denarii - cost);
  assert.equal(answerCard(answered, id), null);
  const start = cardDay('floralia') + FESTIVAL_NOTICE;
  for (const day of [start - 1, start, start + 3, start + 10, start + 30]) {
    goTo(answered, day);
    const again = reopened(answered);
    assert.deepEqual(again.events, answered.events);
    assert.equal(again.denarii, denarii - cost);
    assert.equal(arrivalRate(again), welcome(again) * (day >= start && day < start + 6 + 12 ? 2 : 1), `day ${day}`);
    assert.equal(Boolean(festivalOn(again)), day >= start && day < start + 6);
  }
});

test('a big festival decorates every site, a small one the first; both let two houses grow', () => {
  for (const [size, decorated] of [['big', 3], ['small', 1]]) {
    const city = oldCity();
    goTo(city, cardDay('floralia'));
    answerCard(city, size);
    goTo(city, cardDay('floralia') + FESTIVAL_NOTICE);
    assert.equal(siteArtToday(city).filter(Boolean).length, decorated);
    assert.equal(growSteps(city), 2);
    assert.equal(arrivalRate(city), welcome(city) * (size === 'big' ? 2 : 1));
  }
});

test('every card stays open for 20 real seconds at every speed, and a pause or a save adds none', () => {
  for (const speed of [1, 2, 5]) {
    for (const type of ['festival', 'firewood', 'fire']) {
      let city = oldCity();
      city.speedScale = speed;
      goTo(city, { festival: cardDay('floralia'), firewood: 245, fire: 400 }[type]);
      if (type === 'fire') {
        const { x, y } = city.residences[0];
        city.residences[0].fire = { day: 400, until: 440 };
        city.events.card = { type, x, y, until: 411 };
      }
      assert.equal(cardOf(city).type, type);
      city.elapsedGameSeconds = (city.gameDay - 1) * SECONDS_PER_DAY;
      const frame = 0.05;
      let seen = 0;
      while (cardOf(city)) {
        city.elapsedGameSeconds += frame * clockSpeed(city);
        seen += frame;
        goTo(city, Math.floor(city.elapsedGameSeconds / SECONDS_PER_DAY) + 1);
        if (Math.round(seen / frame) % 100 === 0) city = reopened(city);
      }
      assert.ok(seen >= 20 && seen < 60, `${type} at ${speed}x: ${seen.toFixed(1)} s`);
      assert.equal(clockSpeed(city), speed, 'back to the chosen speed');
    }
  }
});

test('a festival without food: one house gets worse at each step, as on any other day', () => {
  const city = oldCity();
  goTo(city, cardDay('floralia'));
  answerCard(city, 'big');
  goTo(city, cardDay('floralia') + FESTIVAL_NOTICE);
  assert.equal(growSteps(city), 2);
  const levels = () => city.residences.reduce((sum, { level }) => sum + level, 0);
  city.foodStock = 0;
  const before = levels();
  assert.equal(growthStep(city, growSteps(city)).length, 1);
  assert.equal(levels(), before - 1);
});

test('without firewood no house gets better in winter, and none gets worse', () => {
  const buy = (answer) => {
    const city = createGameState();
    city.residences.filter(({ level }) => level < 2).forEach((home) => { home.residents = 8; }); // ready to improve
    goTo(city, 245);
    assert.equal(cardOf(city).type, 'firewood');
    answerCard(city, answer);
    goTo(city, 280);
    return city;
  };
  const cold = buy('none');
  assert.ok(isCold(cold));
  assert.equal(growHouses(cold), null);
  assert.ok(cold.residences.some((home) => homeNeeds(cold, home) === 'cold'));
  const warm = buy('buy');
  assert.ok(!isCold(warm));
  assert.equal(growHouses(warm).change, 1);
  goTo(warm, 361 + 275); // next winter asks again
  assert.ok(isCold(warm));
});

test('saving in the middle of a fire: same dice, same repair, paid once', () => {
  const city = withSeed(3);
  let day = 360;
  while (cardOf(city)?.type !== 'fire') goTo(city, day += 1);
  const copy = reopened(city);
  const burnt = (state) => [...state.residences, ...state.buildings].filter(({ fire }) => fire);
  assert.equal(burnt(copy).length, 1);
  const { denarii } = copy;
  const { cost } = cardOf(copy).options[0];
  answerCard(copy, 'fast');
  assert.equal(copy.denarii, denarii - cost);
  const later = reopened(copy);
  goTo(later, day + 3);
  assert.equal(burnt(later).length, 0, 'three days');
  assert.equal(later.denarii, denarii - cost);
  // Left alone it takes forty, and both cities meet the same next fires.
  goTo(city, day + 39);
  assert.equal(burnt(city).length, 1);
  goTo(city, day + 40);
  assert.equal(burnt(city).length, 0);
  goTo(later, day + 40);
  assert.equal(later.events.seed, city.events.seed);
});

test('a burnt building is closed, a burnt house stops growing, nobody leaves', () => {
  const city = createGameState();
  const home = city.residences.find(({ residents }) => residents > 0);
  const { residents, level } = home;
  home.fire = { day: 1, until: 41 };
  assert.equal(homeNeeds(city, home), 'repair');
  assert.deepEqual([home.residents, home.level], [residents, level]);
  const school = { kind: 'school', workersAssigned: 10, workersRequired: 10 };
  assert.ok(isServing(school));
  assert.ok(!isServing({ ...school, fire: { day: 1, until: 41 } }));
});

test('taking a burnt building down closes its card', () => {
  const city = withSeed(3);
  let day = 360;
  while (cardOf(city)?.type !== 'fire') goTo(city, day += 1);
  const at = cardOf(city).item;
  city.residences = city.residences.filter((item) => item !== at);
  city.buildings = city.buildings.filter((item) => item !== at);
  assert.equal(cardOf(city), null);
  goTo(city, day + 1);
  assert.equal(city.events.card, null);
});

test('a well makes fires rarer where it reaches, prefects rarer still', () => {
  const city = createGameState();
  const home = city.residences.find(({ residents }) => residents > 0);
  assert.equal(fireRisks(city).get(home), 1);
  city.buildings.push({ kind: 'well', x: home.x + 1, y: home.y, access: [0, 0], jobs: 0 });
  const withWell = fireRisks(city).get(home);
  city.buildings.push({ kind: 'prefecture', x: home.x - 1, y: home.y, access: [0, 0], workersRequired: 6, workersAssigned: 6 });
  assert.ok(fireRisks(city).get(home) < withWell && withWell < 1);
});

test('a save from before the events starts them from today; a broken one is refused', () => {
  const saved = JSON.parse(JSON.stringify(serializeCity(Object.assign(createGameState(), { gameDay: 700, elapsedGameSeconds: 1398 }))));
  delete saved.events;
  const city = restoreCity(saved);
  assert.equal(city.events.day, 700);
  assert.equal(cardOf(city), null);
  assert.deepEqual(advanceEvents(city), []);
  assert.throws(() => restoreCity({ ...saved, events: { ...createGameState().events, card: { type: 'plague', until: 3 } } }));
});
