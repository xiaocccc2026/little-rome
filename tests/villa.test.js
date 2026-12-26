import test from 'node:test';
import assert from 'node:assert/strict';
import { gardenTiles, houseArt, housePlace } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { detailsOf } from '../src/details.js';
import { villaFountainAdvice } from '../src/guidance.js';
import { moodOf } from '../src/mood.js';
import { createGameState, populationOf, settleCityMonth } from '../src/game-state.js';
import { takenTiles } from '../src/orders.js';
import { VILLA, advanceVillas, gardenFor, villaDone, villaInfo, villaLacks, villasOf } from '../src/villa.js';

// A city where the given homes are level 8 and everything looks after
// them: fountain, temple, theater, and a mood well over 80.
function caredCity(spots = [[6, 5]]) {
  const city = createGameState();
  city.residences = spots.map(([x, y]) => ({
    x, y, residents: 40, capacity: 52, level: 7, workersRecruited: 0, buildersAssigned: 0
  }));
  city.population = populationOf(city);
  for (const building of city.buildings) {
    if (building.kind === 'temple') building.workersAssigned = 2;
    if (building.kind === 'theater') building.workersAssigned = 8;
    if (building.kind === 'market') { building.complete = true; delete building.progress; }
  }
  const staffed = (kind, x, y, of) => ({
    kind, x, y, public: true, complete: true, workersRequired: of, workersAssigned: of, monthlyMaintenance: 1, access: [x, y + 1]
  });
  city.buildings.push(
    { kind: 'fountain', x: 10, y: 4, wet: true, complete: true, workersRequired: 4, workersAssigned: 4, monthlyMaintenance: 1, access: [10, 5] },
    staffed('school', 12, 4, 4), staffed('library', 14, 4, 4), staffed('clinic', 16, 4, 2),
    staffed('bathhouse', 12, 8, 4),
    { kind: 'fountain', x: 2, y: 10, wet: true, complete: true, workersRequired: 4, workersAssigned: 4, monthlyMaintenance: 1, access: [2, 11] },
    staffed('small-temple', 16, 10, 2), staffed('clinic', 0, 11, 2),
    { kind: 'market', x: 4, y: 10, complete: true, access: [4, 11] },
    { kind: 'arena', x: 22, y: 12, complete: true, workersRequired: 100, workersAssigned: 100, access: [22, 13] }
  );
  city.foodStock = 900;
  return city;
}
const days = (city, count) => {
  const news = [];
  for (let i = 0; i < count; i += 1) { city.gameDay += 1; news.push(...advanceVillas(city)); }
  return news;
};

test('thirty good days, then ten days of building, then a villa (#175)', () => {
  const city = caredCity();
  const [home] = city.residences;
  assert.deepEqual(villaLacks(city, home), []);
  assert.ok(gardenFor(city, home));
  assert.deepEqual(days(city, VILLA.readyDays - 1), []);
  assert.equal(home.villa, undefined);
  const [started] = days(city, 1);
  assert.equal(started.type, 'villa-started');
  assert.equal(houseArt(home), 'villa-site');
  assert.equal(gardenTiles(home).length, 3);
  // The garden is taken while it is built and after.
  for (const tile of gardenTiles(home)) assert.ok(takenTiles(city).has(String(tile)), String(tile));
  assert.deepEqual(days(city, VILLA.buildDays - 1), []);
  const [done] = days(city, 1);
  assert.equal(done.type, 'villa-done');
  assert.ok(villaDone(home));
  assert.match(houseArt(home), /^villa(-b)?$/);
  assert.deepEqual(housePlace(home), { art: houseArt(home), x: home.villa.x, y: home.villa.y });
  assert.equal(home.residents, 40, 'the same people live there');
});

test('without a fountain, or without the contentment, it never grows', () => {
  const dry = caredCity();
  dry.buildings.filter(({ kind }) => kind === 'fountain').forEach((one) => { one.wet = false; });
  assert.ok(villaLacks(dry, dry.residences[0]).includes('fountain'));
  days(dry, 90);
  assert.equal(dry.residences[0].villa, undefined);

  const glum = caredCity();
  glum.buildings = glum.buildings.filter(({ kind }) => !['school', 'library', 'clinic', 'bathhouse'].includes(kind));
  glum.buildings.filter(({ kind }) => kind === 'market').forEach((one) => { one.complete = false; });
  assert.ok(villaLacks(glum, glum.residences[0]).includes('mood'));
  days(glum, 90);
  assert.equal(glum.residences[0].villa, undefined);
});

test('a decoration on the garden ground stops it; a road does too', () => {
  const city = caredCity();
  const [home] = city.residences;
  const front = gardenFor(city, home);
  const garden = [[front.x - 1, front.y - 1], [front.x, front.y - 1], [front.x - 1, front.y], [front.x, front.y]]
    .filter(([x, y]) => x !== home.x || y !== home.y);
  city.decor.push({ kind: 'flowers', x: garden[0][0], y: garden[0][1] });
  assert.ok(villaLacks(city, home).includes('garden'));
  days(city, 90);
  assert.equal(home.villa, undefined, 'the player put something there, so it does not grow');
  city.decor = [];
  days(city, VILLA.readyDays);
  assert.ok(home.villa, 'cleared again, it grows');
});

test('a city has at most four villas', () => {
  const city = caredCity([[0, 4], [0, 8], [6, 8], [12, 10], [15, 8]]);
  days(city, VILLA.readyDays + VILLA.buildDays);
  assert.equal(villasOf(city).length, VILLA.most);
  assert.equal(city.residences.filter((home) => villaDone(home)).length, VILLA.most);
  const waiting = city.residences.find((home) => !home.villa);
  assert.ok(waiting);
  assert.ok(villaInfo(city, waiting).lacks.includes('cap'));
});

test('sixty days without its care and it is a great house again', () => {
  const city = caredCity();
  const [home] = city.residences;
  days(city, VILLA.readyDays + VILLA.buildDays);
  assert.ok(villaDone(home));
  const garden = gardenTiles(home).map(String);
  city.buildings.filter(({ kind }) => kind === 'fountain').forEach((one) => { one.wet = false; });
  days(city, VILLA.lackDays - 1);
  assert.ok(villaDone(home), 'still a villa at fifty-nine days');
  const [gone] = days(city, 1);
  assert.equal(gone.type, 'villa-gone');
  assert.equal(home.villa, undefined);
  assert.equal(home.level, 7);
  for (const tile of garden) assert.ok(!takenTiles(city).has(tile), 'the garden is grass again');
});

test('a villa pays three tenths more tax, for the same people', () => {
  const plain = caredCity();
  const villa = caredCity();
  days(villa, VILLA.readyDays + VILLA.buildDays);
  const before = settleCityMonth(plain).taxRevenue;
  const after = settleCityMonth(villa).taxRevenue;
  assert.ok(Math.abs(after / before - VILLA.tax) < 1e-9, `${before} -> ${after}`);
});

test('the save remembers a villa; an old save opens without one', () => {
  const city = caredCity();
  days(city, VILLA.readyDays + VILLA.buildDays);
  const [home] = city.residences;
  const back = restoreCity(serializeCity(city));
  const restored = back.residences.find(({ x, y }) => x === home.x && y === home.y);
  assert.deepEqual(restored.villa, home.villa);
  assert.equal(houseArt(restored), houseArt(home));
  assert.deepEqual(gardenTiles(restored), gardenTiles(home));

  const old = serializeCity(city);
  for (const one of old.residences) { delete one.villa; delete one.villaReady; }
  assert.ok(restoreCity(old).residences.every((one) => !one.villa));

  const bad = serializeCity(city);
  bad.residences[0].villa = { x: 99, y: 99 };
  assert.throws(() => restoreCity(bad), /villa/);
});

test('the card says who lives there and why it could grow', () => {
  const city = caredCity();
  days(city, VILLA.readyDays + VILLA.buildDays);
  const { lines } = detailsOf(city, city.residences[0]);
  const keys = lines.map(({ key }) => key);
  assert.ok(keys.includes('villaWho') || keys.includes('villaHome'), keys.join(','));
  assert.ok(keys.includes('villaWhy'), keys.join(','));
});

test('a winter without firewood does not take the villa away (#175)', () => {
  const city = caredCity();
  // No school or library: contentment 85 in the warm months, 70 in a
  // cold winter -- under the line only because of the cold.
  city.buildings = city.buildings.filter(({ kind }) => !['school', 'library'].includes(kind));
  days(city, VILLA.readyDays + VILLA.buildDays);
  const [home] = city.residences;
  assert.ok(villaDone(home));
  assert.equal(moodOf(city, home).score, 85);
  city.gameDay = 271; // first day of winter, no firewood bought
  assert.equal(moodOf(city, home).score, 70);
  assert.ok(villaLacks(city, home).includes('mood'));
  days(city, 89); // the whole winter, longer than the sixty days
  assert.ok(villaDone(home), 'still a villa at winter\'s end');
  assert.equal(home.villa.lack, 0, 'cold days never counted');
  // A lack that is not the cold still counts, winter or not.
  city.buildings.filter(({ kind }) => kind === 'fountain').forEach((one) => { one.wet = false; });
  days(city, VILLA.lackDays);
  assert.equal(home.villa, undefined, 'sixty days without a fountain and it goes');
});

test('the advisor mentions the fountain once, when money is spare (#175)', () => {
  const city = caredCity();
  city.buildings = city.buildings.filter(({ kind }) => kind !== 'fountain');
  const search = { choices: (kind) => kind === 'aqueduct' ? [{ tiles: [[10, 3]] }] : [{}] };
  city.denarii = 100;
  assert.equal(villaFountainAdvice(city, search), null, 'not while money is tight');
  city.denarii = 10000;
  const advice = villaFountainAdvice(city, search);
  assert.equal(advice.key, 'villaFountain');
  assert.equal(advice.order, 'fountain');
  city.buildings.push({ kind: 'fountain', x: 10, y: 4, wet: false, complete: true, workersRequired: 4, workersAssigned: 4, monthlyMaintenance: 1, access: [10, 5] });
  const water = villaFountainAdvice(city, search);
  assert.equal(water.key, 'villaAqueduct', 'a dry fountain is not asked for again; its water is');
  assert.equal(water.order, 'aqueduct');
});
