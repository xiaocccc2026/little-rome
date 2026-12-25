import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { SECONDS_PER_DAY, createGameState, populationOf, settleCityMonth } from '../src/game-state.js';
import { advanceProject, completeProject, placeOrder, planOrder } from '../src/orders.js';
import { SAVE_SCHEMA_VERSION, createSaveStore } from '../src/save.js';

function playedCity() {
  const city = createGameState();
  const house = placeOrder(city, planOrder(city, 'housing').plan).project;
  while (!advanceProject(house, 3, 1));
  completeProject(city, house).residents = 5;
  city.population += 5;
  advanceProject(placeOrder(city, planOrder(city, 'farm').plan).project, 2, 7);
  city.buildings.find(({ kind }) => kind === 'market').progress = 41.5;
  city.buildings[0].workersAssigned = 3;
  city.gameDay = 31;
  city.elapsedGameSeconds = 60.25;
  city.speedScale = 5;
  settleCityMonth(city);
  return city;
}

test('a city comes back from storage exactly as it was', async () => {
  const city = playedCity();
  const store = createSaveStore({ indexedDB: null });
  await store.save(0, serializeCity(city));
  const record = await store.load(0);
  assert.equal(record.saveSchemaVersion, SAVE_SCHEMA_VERSION);
  assert.deepEqual(restoreCity(record.state), city);
});

test('population is not stored but counted from the houses', () => {
  const city = playedCity();
  const saved = serializeCity(city);
  assert.ok(!('population' in saved));
  assert.equal(restoreCity(saved).population, populationOf(city));
  assert.equal(createGameState().population, populationOf(createGameState()));
});

test('a version 2 save loads, with the starting layout and its own numbers', () => {
  const old = { funds: 3120, population: 240, speed: 2, paused: true, gameDay: 65, warehouseStock: 55, foodStock: 1400 };
  const city = restoreCity(old);
  assert.equal(city.denarii, 3120);
  assert.equal(city.population, 240);
  assert.equal(populationOf(city), 240);
  assert.deepEqual([city.speedScale, city.paused, city.gameDay], [2, true, 65]);
  assert.deepEqual([city.warehouseStock, city.foodStock], [55, 1400]);
  assert.deepEqual(city.roads, createGameState().roads);
  assert.equal(restoreCity({ funds: 10, population: 40, speed: 1, paused: false }).population, 40);
});

test('a v0.2.54 save keeps its date and gets house levels and order counts', () => {
  const city = playedCity();
  const saved = serializeCity(city);
  delete saved.built;
  delete saved.goalsDone;
  saved.elapsedGameSeconds = 30 * 60 + 5;
  saved.residences.forEach((home) => { home.level = 1; });
  const restored = restoreCity(saved);
  assert.equal(restored.gameDay, 31);
  assert.equal(restored.elapsedGameSeconds, 30 * SECONDS_PER_DAY);
  assert.equal(restored.built.housing, 1);
  assert.ok(restored.residences.some(({ level }) => level > 3));
});

test('broken saves are refused', () => {
  const broken = [
    null, {}, { funds: 'x', population: 3 },
    { ...serializeCity(createGameState()), denarii: null },
    { ...serializeCity(createGameState()), speedScale: 7 },
    { ...serializeCity(createGameState()), roads: [{ x: 1 }] },
    { ...serializeCity(createGameState()), projects: [{ kind: 'palace', x: 1, y: 1 }] },
    { ...serializeCity(createGameState()), buildings: [{ kind: 'colosseum', x: 1, y: 1 }] }
  ];
  broken.forEach((state) => assert.throws(() => restoreCity(state), /invalid/));
});

test('missing newer fields get their defaults', () => {
  const saved = serializeCity(createGameState());
  delete saved.projects;
  delete saved.immigrantsArrived;
  const city = restoreCity(saved);
  assert.deepEqual(city.projects, []);
  assert.equal(city.immigrantsArrived, 0);
});

test('a save from before year two gets zero counts for the new orders', () => {
  const saved = serializeCity(createGameState());
  saved.built = { road: 2, housing: 3, farm: 1 };
  const city = restoreCity(saved);
  assert.deepEqual(
    [city.built.road, city.built.school, city.built['vegetable-farm'], city.built.well],
    [2, 0, 0, 0]);
});

test('a city with pending-picture buildings saves and loads', () => {
  const city = createGameState();
  for (const kind of ['school', 'well', 'vegetable-farm']) {
    const project = placeOrder(city, planOrder(city, kind).plan).project;
    while (!advanceProject(project, 3, 1));
    completeProject(city, project);
  }
  const restored = restoreCity(serializeCity(city));
  assert.deepEqual(restored.buildings, city.buildings);
  assert.deepEqual(restored.built, city.built);
});
