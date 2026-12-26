import test from 'node:test';
import assert from 'node:assert/strict';
import { detailsOf, wayToMend } from '../src/details.js';
import { createGameState } from '../src/game-state.js';
import { SIGNS } from '../src/info-view.js';
import { LEVELS, MAP_VIEWS, infoMap, stepForView } from '../src/info-map.js';
import { cityMood, moodOf } from '../src/mood.js';
import { ORDER_KINDS, completeProject, orderChoices, placeOrder } from '../src/orders.js';
import { translations } from '../src/i18n.js';
import { insightWords } from '../src/i18n-insight.js';
import { playCity } from './play-city.mjs';

const lived = (city) => city.residences.filter(({ residents }) => residents > 0);
const build = (city, { order, turn }) => {
  const { project } = placeOrder(city, orderChoices(city, order)[turn]);
  const made = completeProject(city, project);
  if (made.public) made.workersAssigned = made.workersRequired;
  return made;
};

test('every question answers for every lived-in home, and looking changes nothing', () => {
  const city = createGameState();
  const before = JSON.stringify(city);
  for (const view of MAP_VIEWS) {
    const { levels, counts } = infoMap(city, view);
    assert.ok(lived(city).every((home) => LEVELS.includes(levels.get(home))), view);
    assert.equal(LEVELS.reduce((sum, level) => sum + counts[level], 0), levels.size);
    stepForView(city, view);
  }
  city.residences.forEach((home) => detailsOf(city, home));
  city.buildings.forEach((building) => detailsOf(city, building));
  assert.equal(JSON.stringify(city), before);
});

test('what the button suggests makes the map greener', () => {
  for (const [view, kind] of [['water', 'well'], ['health', 'clinic'], ['education', 'school'], ['fire', 'prefecture'], ['mood', 'well']]) {
    const city = createGameState();
    city.denarii = 5000;
    const poor = infoMap(city, view).counts.poor;
    const mood = cityMood(city);
    const step = stepForView(city, view);
    assert.equal(step.order, kind, view);
    build(city, step);
    if (view === 'mood') assert.ok(cityMood(city) > mood);
    else assert.ok(infoMap(city, view).counts.poor < poor, view);
  }
});

test('mood stays between 0 and 100 and counts people, not houses', () => {
  const city = createGameState();
  const [home] = lived(city);
  const usual = moodOf(city, home).score;
  city.foodStock = 0;
  assert.ok(moodOf(city, home).score < usual);
  assert.equal(moodOf(city, home).lacks[0], 'food');
  home.fire = { day: 1, until: 20 };
  assert.ok(moodOf(city, home).score >= 0);
  assert.equal(moodOf(city, home).lacks[0], 'fire');
  city.residences.forEach((item) => { item.residents = 0; });
  assert.equal(cityMood(city), 0);
});

test('a house says what it lacks, and the button builds it within reach', () => {
  const city = createGameState();
  city.denarii = 5000;
  lived(city).forEach((item) => { item.level = 3; }); // homes fine enough to want a well
  const home = lived(city).find((item) => detailsOf(city, item).lacks.some(({ act }) => act?.order === 'well'));
  const { act } = detailsOf(city, home).lacks.find((item) => item.act?.order === 'well');
  build(city, wayToMend(city, act));
  assert.ok(!detailsOf(city, home).lacks.some((item) => item.act?.order === 'well'));
});

test('a house nobody can walk to asks for a road that reaches it', () => {
  const city = createGameState();
  city.denarii = 5000;
  const home = { x: 13, y: 2, residents: 0, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 };
  city.residences.push(home);
  const { lacks } = detailsOf(city, home);
  assert.equal(lacks[0].key, 'road');
  assert.ok(lacks[0].act);
});

test('a building short of staff, a full shelf, an empty workshop: each says its remedy', () => {
  const city = createGameState();
  const of = (kind) => city.buildings.find((building) => building.kind === kind);
  assert.equal(detailsOf(city, of('temple')).lacks[0].key, 'staffClosed'); // people without work: the recruiter finds them
  city.residences.forEach((home) => { home.workersRecruited = home.residents; });
  assert.deepEqual(detailsOf(city, of('temple')).lacks[0].act, { order: 'housing' });
  of('workshop').raw = 0;
  of('workshop').batch = null;
  assert.deepEqual(detailsOf(city, of('workshop')).lacks[0].act, { order: 'clay-pit' });
  city.stock.pottery = 1000;
  city.harbour.orders.pottery.on = false;
  assert.deepEqual(detailsOf(city, of('warehouse')).lacks[0].act, { trade: 'pottery' });
  city.harbour.orders.pottery.on = true; // already for sale: nothing to press
  assert.equal(detailsOf(city, of('warehouse')).lacks[0].act, null);
  // Grapes nobody presses: said at once, not when the pile is full.
  assert.deepEqual(detailsOf(city, of('vineyard')).lacks[0].act, { order: 'winery' });
  city.population = 5000;
  assert.equal(detailsOf(city, of('granary')).lacks[0].act.order, 'farm');
});

test('two years of play: every card has its words in three languages', () => {
  const fill = (locale, key, params) => {
    const text = translations[locale][key];
    assert.ok(text, `${locale}.${key}`);
    for (const [, hole] of text.matchAll(/\{(\w+)\}/g)) assert.notEqual(params[hole], undefined, `${key}: ${hole}`);
  };
  const check = (city) => {
    for (const thing of [...city.residences, ...city.buildings]) {
      const { lines, lacks } = detailsOf(city, thing);
      for (const locale of Object.keys(insightWords)) {
        lines.forEach(({ key, params }) => fill(locale, `detail_${key}`, { feeling: '', ...params }));
        lacks.forEach(({ key, params }) => fill(locale, `lack_${key}`, params));
      }
      for (const { act } of lacks) if (act?.order) assert.ok(ORDER_KINDS.includes(act.order));
      for (const { params: { building } } of lacks) if (building) assert.ok(translations.en[`label_${building}`] ?? translations.en[building], building);
    }
  };
  playCity({ years: 2, onDay: (city) => { if (city.gameDay % 45 === 0) check(city); } });
});

test('each question and level has its words, and a sign beside the colour', () => {
  for (const words of Object.values(insightWords)) {
    for (const view of MAP_VIEWS) {
      assert.ok(words[`info_${view}`] && words[`infoText_${view}`]);
      for (const level of LEVELS) assert.ok(words[`info_${view}_${level}`]);
    }
  }
  assert.equal(new Set(Object.values(SIGNS)).size, 3);
});
