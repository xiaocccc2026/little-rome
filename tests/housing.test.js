import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_ART, houseArt } from '../src/city-art.js';
import { buildingOf, createGameState, settleCityMonth } from '../src/game-state.js';
import { GOALS, adviceFor, advanceGoals, currentGoal } from '../src/guidance.js';
import { PALETTE, SEASON_GROUND, SEASON_LEAVES, recolourPixels } from '../src/pixel-art.js';
import { MARKET_LEVEL, bestHouseLevel, growHouses, homeNeeds, startingHouseLevel } from '../src/housing.js';

const finishMarket = (city) => Object.assign(buildingOf(city, 'market'), { complete: true, progress: 100 });
const growAll = (city) => { let steps = 0; while (growHouses(city)?.change === 1) steps += 1; return steps; };

test('the centre may hold a palace, the edge stays modest, all start with room to grow', () => {
  const city = createGameState();
  const best = city.residences.map(bestHouseLevel);
  assert.equal(Math.max(...best), 7);
  assert.ok(Math.min(...best) <= 1);
  assert.ok(city.residences.every((home) => home.level === startingHouseLevel(home) && home.level < bestHouseLevel(home)));
  assert.ok(city.residences.every((home) => CITY_ART[houseArt(home)]));
});

test('food and a finished market take houses up, one at a time', () => {
  const city = createGameState();
  city.residences.forEach((home) => { home.residents = 28; });
  growAll(city);
  assert.ok(city.residences.every(({ level }, index) =>
    level < MARKET_LEVEL || level === startingHouseLevel(city.residences[index])), 'no market, no fine houses');
  assert.ok(city.residences.some((home) => homeNeeds(city, home) === 'market'));
  finishMarket(city);
  const { home, change } = growHouses(city);
  assert.equal(change, 1);
  assert.ok(home.level >= 1);
  growAll(city);
  assert.ok(city.residences.every((item) => ['best', 'road'].includes(homeNeeds(city, item))));
});

test('a house says what it is waiting for', () => {
  const city = createGameState();
  finishMarket(city);
  const home = city.residences[0];
  assert.equal(homeNeeds(city, home), null);
  assert.equal(homeNeeds(city, { ...home, residents: 1 }), 'people');
  assert.equal(homeNeeds({ ...city, foodStock: 0 }, home), 'food');
  assert.equal(homeNeeds({ ...city, roads: [] }, home), 'road');
  assert.equal(homeNeeds(city, { ...home, level: bestHouseLevel(home) }), 'best');
});

test('with an empty granary houses fall back, never below a tent', () => {
  const city = createGameState();
  city.foodStock = 0;
  assert.equal(growHouses(city).change, -1);
  for (let step = 0; step < 200; step += 1) growHouses(city);
  assert.ok(city.residences.filter(({ residents }) => residents > 0).every(({ level }) => level === 0));
  assert.equal(growHouses(city), null);
});

test('better houses pay more tax', () => {
  const plain = createGameState();
  const fine = createGameState();
  finishMarket(fine);
  growAll(fine);
  assert.ok(settleCityMonth(fine).taxRevenue > settleCityMonth(plain).taxRevenue);
});

test('goals come one at a time and are ticked off in order', () => {
  const city = createGameState();
  assert.deepEqual(advanceGoals(city), []);
  assert.equal(currentGoal(city).id, 'firstHouse');
  city.built.housing = 1;
  assert.deepEqual(advanceGoals(city), ['firstHouse']);
  assert.equal(currentGoal(city).id, 'people250');
  city.population = 600;
  city.built.farm = 1;
  buildingOf(city, 'theater').workersAssigned = 8;
  assert.deepEqual(advanceGoals(city), ['people250', 'firstFarm', 'theaterStaff']);
  city.gameDay = 361;
  city.denarii = -1;
  assert.deepEqual(advanceGoals(city), [], 'winter in debt does not count');
  city.denarii = 5;
  assert.deepEqual(advanceGoals(city), ['firstWinter', 'people500']);
  // Year two keeps going: the new buildings, then more people.
  assert.equal(currentGoal(city).id, 'firstSchool');
  city.built.school = 1;
  city.built.bathhouse = 1;
  city.population = 800;
  assert.deepEqual(advanceGoals(city), ['firstSchool', 'firstBathhouse', 'people750']);
  assert.equal(currentGoal(city).id, 'firstLibrary');
  city.built.library = 2;
  city.built.well = 1;
  city.built['vegetable-farm'] = 1;
  city.built.school = 2;
  city.population = 1600;
  advanceGoals(city);
  assert.equal(currentGoal(city), null);
  assert.equal(city.goalsDone, GOALS.length);
});

test('the advisor reads the numbers and names the order that helps', () => {
  const city = createGameState();
  assert.equal(adviceFor(city).key, 'marketSoon');
  finishMarket(city);
  assert.equal(adviceFor(city).key, 'allWell');
  city.population = 460;
  city.foodStock = 140;
  assert.deepEqual(adviceFor(city), { key: 'foodLow', params: { months: 2 }, order: 'farm' });
  city.foodStock = 0;
  assert.equal(adviceFor(city).key, 'foodOut');
  city.foodStock = 2000;
  assert.equal(adviceFor(city).key, 'foodShrinking');
  city.population = 200;
  city.denarii = 120;
  assert.equal(adviceFor(city).key, 'treasuryLow');
  city.denarii = 2000;
  city.residences.forEach((home) => { home.residents = 28; });
  assert.deepEqual(adviceFor(city), { key: 'housingFull', params: { vacant: 0 }, order: 'housing' });
  city.population = 900;
  city.foodStock = 2400;
  city.buildings.push(...Array.from({ length: 3 }, () => ({ kind: 'wheat-farm', x: 0, y: 0 })));
  assert.equal(adviceFor(city).key, 'unemployed');
});

test('seasons only trade palette colours, and leave clear pixels alone', () => {
  for (const swaps of [...Object.values(SEASON_GROUND), ...Object.values(SEASON_LEAVES)]) {
    for (const [from, to] of Object.entries(swaps)) assert.ok(PALETTE[from] && PALETTE[to]);
  }
  const rgba = (hex, alpha) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).concat(alpha);
  const data = [...rgba(PALETTE.G2, 255), ...rgba(PALETTE.R, 255), ...rgba(PALETTE.G2, 0)];
  recolourPixels({ data }, SEASON_GROUND.winter);
  assert.deepEqual(data, [...rgba(PALETTE.S4, 255), ...rgba(PALETTE.R, 255), ...rgba(PALETTE.G2, 0)]);
});
