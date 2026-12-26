import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { buildingOf, createGameState, populationOf } from '../src/game-state.js';
import { adviceFor, currentGoal } from '../src/guidance.js';
import { LEVEL_SERVICES, capacityOf, growHouses, homeNeeds, missingServices, surveyHomes } from '../src/housing.js';
import { planOrder } from '../src/orders.js';
import { SERVICES, SERVICE_RANGE, homesReached, isServing, servicesOf, tilesReached } from '../src/services.js';
import { playCity } from './play-city.mjs';

// One full house by the road, and one of each service around it.
function village() {
  const city = createGameState();
  const home = city.residences.find(({ x, y }) => x === 6 && y === 5);
  Object.assign(home, { level: 0, residents: 28 });
  city.residences = [home];
  city.stock = { pottery: 5, oil: 5, wine: 5, marble: 0 };
  Object.assign(buildingOf(city, 'market'), { complete: true });
  for (const kind of ['temple', 'theater']) buildingOf(city, kind).workersAssigned = buildingOf(city, kind).workersRequired;
  for (const [kind, x, y, workersRequired] of [['well', 8, 2, 0], ['school', 11, 5, 10], ['bathhouse', 7, 11, 10], ['library', 12, 3, 20]]) {
    city.buildings.push({ kind, x, y, public: true, workersRequired, workersAssigned: workersRequired });
  }
  return { city, home };
}
const without = (city, service) => ({
  ...city, stock: { ...city.stock, ...(service in city.stock ? { [service]: 0 } : {}) }, buildings: city.buildings.filter(({ kind }) => kind !== service)
});

test('every level needs its services: one short and the house waits, back again and it grows', () => {
  LEVEL_SERVICES.forEach((services, level) => {
    for (const service of services) {
      const { city, home } = village();
      home.level = level - 1;
      const short = without(city, service);
      assert.equal(homeNeeds(short, home), service, `level ${level} without ${service}`);
      assert.equal(growHouses(short), null);
      assert.equal(homeNeeds(city, home), null, `level ${level} with ${service}`);
      assert.equal(growHouses(city).home.level, level);
      assert.equal(home.capacity, capacityOf({ level }));
    }
  });
});

test('with everything around, a tent becomes a palace for 52', () => {
  const { city, home } = village();
  while (growHouses(city));
  assert.deepEqual([home.level, home.capacity, homeNeeds(city, home)], [7, 52, 'best']);
});

test('a house lists all it lacks, not just the first thing', () => {
  const { city, home } = village();
  home.level = 4;
  const bare = { ...city, buildings: city.buildings.filter(({ kind }) => !['temple', 'school'].includes(kind)) };
  assert.deepEqual(missingServices(home, surveyHomes(bare)), ['temple', 'school']);
});

test('a building with less than half its staff serves nobody', () => {
  const { city, home } = village();
  const school = buildingOf(city, 'school');
  school.workersAssigned = 4;
  assert.ok(!isServing(school) && !servicesOf(city).get(home).has('school'));
  school.workersAssigned = 5;
  assert.ok(isServing(school) && servicesOf(city).get(home).has('school'));
  Object.assign(buildingOf(city, 'market'), { complete: false });
  assert.ok(!servicesOf(city).get(home).has('market'));
  assert.ok(servicesOf(city, { planned: true }).get(home).has('market'), 'the advisor counts it as coming');
});

test('distance counts from the nearest tile, below zero as well', () => {
  const homes = [{ x: -3, y: -3 }];
  for (const kind of SERVICES) {
    const range = SERVICE_RANGE[kind];
    const at = (x) => homesReached(homes, kind, [[x + 1, -3], [x, -3]]).length;
    assert.equal(at(-3 + range), 1, `${kind} at its limit`);
    assert.equal(at(-3 + range + 1), 0, `${kind} one tile too far`);
  }
});

test('the marked ground is exactly the ground a building looks after', () => {
  const tiles = [[2, 2], [1, 2], [2, 1], [1, 1]];
  for (const kind of SERVICES) {
    const marked = new Set(tilesReached(kind, tiles).map(String));
    const everywhere = [];
    for (let x = -20; x <= 24; x += 1) for (let y = -20; y <= 24; y += 1) everywhere.push({ x, y });
    const reached = homesReached(everywhere, kind, tiles).map(({ x, y }) => `${x},${y}`);
    assert.deepEqual(new Set(reached), marked, kind);
  }
});

test('hunger takes a level but throws nobody out', () => {
  const { city, home } = village();
  Object.assign(home, { level: 7, residents: 52, capacity: 52 });
  city.foodStock = 0;
  assert.equal(growHouses(city).change, -1);
  assert.deepEqual([home.level, home.residents, home.capacity], [6, 52, 52]);
  home.residents = 30;
  growHouses(city);
  assert.deepEqual([home.level, home.capacity], [5, 36]);
});

test('an old save keeps every level and everyone in it, and its goals', () => {
  const city = createGameState();
  city.residences.forEach((home, index) => { home.level = index % 8; home.residents = 28; });
  const old = serializeCity(city);
  old.residences.forEach((home) => { home.capacity = 28; });
  delete old.goalsMet;
  delete old.endingDay;
  old.goalsDone = 7; // up to firstSchool, in the order of v0.2.60
  const loaded = restoreCity(old);
  assert.deepEqual(loaded.residences.map(({ level }) => level), old.residences.map(({ level }) => level));
  assert.equal(populationOf(loaded), 28 * 40);
  assert.ok(loaded.residences.every((home) => home.capacity === capacityOf(home)));
  assert.equal(currentGoal(loaded).id, 'firstWell', 'the well moved up the list');
  assert.ok(!('goalsDone' in loaded));
  loaded.goalsMet.push('firstWell');
  assert.equal(currentGoal(loaded).id, 'firstBathhouse');
  // Nothing falls back while there is food, however few services there are.
  const before = loaded.residences.map(({ level }) => level);
  for (let step = 0; step < 100; step += 1) growHouses(loaded);
  assert.ok(loaded.residences.every(({ level }, index) => level >= before[index]));
});

test('the advisor asks for the service most homes wait for, where it reaches them', () => {
  const city = createGameState();
  Object.assign(buildingOf(city, 'market'), { complete: true });
  city.residences.forEach((home) => { if (home.residents > 0) home.level = 3; }); // homes fine enough to wait for a well
  city.goalsMet = ['firstHouse', 'firstWell', 'firstRoad', 'people100', 'schoolOrBath', 'people150', 'firstFarm', 'theaterStaff'];
  const { key, params, order, turn } = adviceFor(city);
  assert.deepEqual([key, params.building, order], ['homesWaiting', 'well', 'well']);
  const { plan } = planOrder(city, order, turn);
  const lived = city.residences.filter(({ residents }) => residents > 0);
  assert.equal(homesReached(lived, 'well', plan.tiles).length, params.count);
  assert.ok(params.count >= 3);
});

for (const movingIn of ['newest', 'oldest']) {
  test(`five years with the advisor, ${movingIn} homes filling first: a big city and the arch, work for most, never in debt`, () => {
    let poorest = Infinity;
    const { city, seen } = playCity({
      years: 5, movingIn, onDay: ({ denarii }) => { poorest = Math.min(poorest, denarii); },
      answer: ({ options }) => options.find(({ affordable }) => affordable).id // events (#44): never the free way out
    });
    // The arch and the plot kept for it take room from houses (#45).
    assert.equal(city.built.arch, 1);
    assert.ok(city.population > 1300, `${city.population} people`);
    assert.ok(seen.maxUnemployment <= 0.2, `unemployment peaked at ${seen.maxUnemployment}`);
    assert.ok(poorest >= 0, `the treasury fell to ${poorest}`);
    assert.deepEqual(seen.unbuildableAdvice, []);
  });
}
