import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BADGES, BADGE_IDS, codexBuildings, takeBadges } from '../src/codex.js';
import { advanceRecord } from '../src/record.js';
import { restoreCity } from '../src/city-save.js';
import { demolish } from '../src/demolish.js';
import { createGameState } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { ORDER_KINDS, completeProject } from '../src/orders.js';
import { createSettings } from '../src/settings.js';
import { settleShip } from '../src/harbour.js';
import { VISITORS } from '../src/visitors.js';
import { playCity } from './play-city.mjs';

const file = (path) => existsSync(new URL(`../${path}`, import.meta.url));
const saved = (city) => JSON.parse(JSON.stringify(city));
const later = (days) => {
  const city = createGameState();
  city.gameDay = days;
  return city;
};
const won = (city) => takeBadges({}, city).fresh;

// For every badge: a city just short of it, and what is missing.
const CITIES = {
  well: [later(5), (city) => { city.built.well = 1; }],
  home: [later(5), (city) => { Object.assign(city.residences[0], { level: 7, residents: 3 }); }],
  roads: [later(5), (city) => { city.built.road = 10; }],
  schools: [Object.assign(later(5), { built: { ...later(5).built, school: 1 } }), (city) => { city.built.library = 1; }],
  baths: [Object.assign(later(5), { built: { ...later(5).built, bathhouse: 1 } }), (city) => { city.built.bathhouse = 2; }],
  festival: [Object.assign(later(300), {}), (city) => { city.events.held = [{ day: 299, size: 'big' }]; }],
  quiet: [Object.assign(later(500), { events: { ...later(5).events, fires: [430] } }), (city) => { city.gameDay = 520; }],
  fed: [Object.assign(later(400), { record: { since: 1, sold: 0, hungry: 200 } }), (city) => { city.gameDay = 560; }],
  sold: [Object.assign(later(5), { record: { since: 1, sold: 99, hungry: null } }), (city) => { city.record.sold = 100; }],
  rich: [Object.assign(later(5), { denarii: 9999 }), (city) => { city.denarii = 10000; }],
  people: [Object.assign(later(5), { mostPeople: 999 }), (city) => { city.mostPeople = 1000; }],
  ratings: [later(5), (city) => { city.cheered = 60; }],
  visitors: [Object.assign(later(5), { visitors: { ...later(5).visitors, met: { poet: 2, trader: 3 } } }), (city) => { city.visitors.met.veteran = 4; }],
  senate: [Object.assign(later(5), { senate: { ...later(5).senate, kept: 2 } }), (city) => { city.senate.kept = 3; }],
  drought: [Object.assign(later(5), { scenario: 'drought', endingDay: 451 }), (city) => { city.endingDay = 450; }],
  poor: [Object.assign(later(5), { scenario: 'poor', endingDay: 781 }), (city) => { city.endingDay = 780; }],
  arch: [later(5), (city) => { city.built.arch = 1; }],
  arena: [later(5), (city) => { city.built.arena = 1; }],
  lighthouse: [later(5), (city) => { city.built.lighthouse = 1; }],
  circus: [later(5), (city) => { city.built.circus = 1; }],
  villa: [later(5), (city) => { city.residences[0].villa = { x: city.residences[0].x, y: city.residences[0].y, lack: 0 }; }]
};

test('every badge can be won, and not a moment too soon', () => {
  assert.deepEqual(Object.keys(CITIES).sort(), [...BADGE_IDS].sort());
  for (const [id, [city, finish]] of Object.entries(CITIES)) {
    assert.ok(!won(city).includes(id), `${id} too soon`);
    finish(city);
    assert.ok(won(city).includes(id), id);
    assert.ok(file(`assets/ui/emblem-${BADGES[id].emblem}.png`), id);
  }
  assert.deepEqual(won(createGameState()), []);
});

test('a badge is won once and stays for the next city', () => {
  const kept = new Map();
  const open = () => createSettings({ storage: () => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }) });
  const city = createGameState();
  city.built.well = 1;
  const first = takeBadges(open().get('badges'), city, 1000);
  assert.deepEqual(first.fresh, ['well']);
  open().set({ badges: first.badges });
  assert.deepEqual(open().get('badges'), { well: 1000 });
  const second = takeBadges(open().get('badges'), city, 2000);
  assert.deepEqual(second.fresh, []);
  assert.equal(second.badges.well, 1000);
  // Another city without a well takes nothing away.
  assert.deepEqual(takeBadges(open().get('badges'), createGameState()).badges, { well: 1000 });
  // Without the settings, what the city still shows comes back.
  kept.clear();
  assert.deepEqual(takeBadges(open().get('badges'), restoreCity(saved(city))).fresh, ['well']);
  // Nonsense in the browser does not break the game.
  kept.set('little-rome-settings', '{"badges":{"well":"yes"}}');
  assert.deepEqual(open().get('badges'), {});
});

test('the city remembers what it sold and when it went hungry, in the save too', () => {
  const city = createGameState();
  city.stock.pottery = 40;
  city.harbour.orders.pottery = { on: true, amount: 10, keep: 0 };
  city.harbour.orders.wheat = { on: true, amount: 5, keep: 0 }; // bought, so it does not count
  city.gameDay = 25;
  city.elapsedGameSeconds = 24 * 2;
  settleShip(city);
  assert.equal(city.stock.pottery, 30);
  assert.equal(city.record.sold, 10);
  city.foodStock = 0;
  advanceRecord(city);
  assert.equal(city.record.hungry, 25);
  assert.deepEqual(restoreCity(saved(city)).record, city.record);
});

test('an old save does not claim a past nobody wrote down', () => {
  const old = saved(later(900));
  delete old.record;
  const city = restoreCity(old);
  assert.deepEqual(city.record, { since: 900, sold: 0, hungry: null });
  assert.ok(!won(city).includes('fed') && !won(city).includes('quiet'));
  assert.throws(() => restoreCity({ ...old, record: { since: 0, sold: 0, hungry: null } }));
  assert.throws(() => restoreCity({ ...old, record: { since: 5, sold: -1, hungry: null } }));
});

test('following the advisor wins most of the badges', () => {
  const badges = new Set();
  playCity({ years: 5, city: createGameState(), movingIn: 'newest', onDay: (city) => {
    advanceRecord(city);
    won(city).forEach((id) => badges.add(id));
  } });
  for (const id of ['well', 'home', 'roads', 'schools', 'baths', 'arch', 'sold', 'rich', 'fed']) assert.ok(badges.has(id), id);
});

test('the codex still knows what was taken down (#108)', () => {
  const count = (city, kind) => codexBuildings(city).find((page) => page.kind === kind).count;
  const build = (city) => {
    city.projects.push({ kind: 'well', x: 5, y: 7, access: [5, 8], tiles: [[5, 7]] });
    return completeProject(city, city.projects.at(-1));
  };
  const takeDown = (city, item) => assert.equal(demolish(city, [{ type: 'building', item }]).reason, undefined);
  const city = createGameState();
  takeDown(city, build(city));
  assert.equal(city.built.well, 0, 'the rules count what stands');
  assert.equal(count(city, 'well'), 1);
  const again = restoreCity(saved(city));
  build(again);
  assert.deepEqual([again.built.well, count(again, 'well')], [1, 2]);
  // A save from before starts from what stands.
  takeDown(again, again.buildings.at(-1));
  build(again);
  assert.equal(count(again, 'well'), 3);
  const old = saved(again);
  delete old.record.gone;
  assert.equal(count(restoreCity(old), 'well'), 1);
  for (const gone of [null, [], { well: -1 }, { well: 'x' }]) assert.throws(() => restoreCity({ ...old, record: { ...old.record, gone } }));
});

test('everything that can be built is in the codex, with a picture and words', () => {
  const pages = codexBuildings(createGameState());
  assert.deepEqual(pages.map(({ kind }) => kind), ORDER_KINDS);
  for (const { picture } of pages) assert.ok(file(picture), picture);
  for (const [locale, words] of Object.entries(translations)) {
    for (const kind of ORDER_KINDS) assert.ok(words[`about_${kind}`] && words[`label_${kind}`], `${locale} ${kind}`);
    for (const id of BADGE_IDS) assert.ok(words[`badge_${id}`] && words[`badgeHow_${id}`], `${locale} ${id}`);
  }
  assert.equal(VISITORS.length, 3);
});
