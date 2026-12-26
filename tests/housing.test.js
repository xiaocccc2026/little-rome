import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_ART, houseArt } from '../src/city-art.js';
import { buildingOf, createGameState, settleCityMonth } from '../src/game-state.js';
import { GOALS, adviceFor, advanceGoals, currentGoal, goalsDone } from '../src/guidance.js';
import { PALETTE, SEASON_GROUND, SEASON_LEAVES, recolourPixels } from '../src/pixel-art.js';
import { capacityOf, growHouses, homeNeeds, startingHouseLevel, surveyHomes } from '../src/housing.js';

const finishMarket = (city) => Object.assign(buildingOf(city, 'market'), { complete: true, progress: 100 });
const growAll = (city) => { let steps = 0; while (growHouses(city)?.change === 1) steps += 1; return steps; };

test('the city starts small, every home with room to grow', () => {
  const city = createGameState();
  const levels = city.residences.map(({ level }) => level);
  assert.equal(Math.max(...levels), 1); // level 2 on the screen (#164)
  assert.equal(Math.min(...levels), 0);
  assert.ok(city.residences.every((home) => home.level === Math.min(1, startingHouseLevel(home)) && home.capacity === capacityOf(home)));
  assert.ok(city.residences.every((home) => CITY_ART[houseArt(home)]));
  // The other starts keep the centre-out town.
  const port = createGameState('port');
  assert.equal(Math.max(...port.residences.map(({ level }) => level)), 5);
  assert.ok(port.residences.every((home) => home.level === startingHouseLevel(home)));
});

test('homes grow one at a time, the poorest first, until a service is missing', () => {
  const city = createGameState();
  city.residences.forEach((home) => { home.residents = 28; });
  const lowest = Math.min(...city.residences.filter((home) => homeNeeds(city, home) === null).map(({ level }) => level));
  const { home, change } = growHouses(city);
  assert.deepEqual([change, home.level], [1, lowest + 1]);
  growAll(city);
  const survey = surveyHomes(city);
  assert.ok(city.residences.every((item) => ['road', 'well'].includes(homeNeeds(city, item, survey))), 'no well yet');
  assert.ok(city.residences.every(({ x, y, level }) => level <= Math.max(2, startingHouseLevel({ x, y }))));
});

test('a house says what it is waiting for', () => {
  const city = createGameState();
  const home = city.residences.find(({ level }) => level === 1);
  home.residents = 28;
  assert.equal(homeNeeds(city, home), null);
  assert.equal(homeNeeds(city, { ...home, residents: 1 }), 'people');
  assert.equal(homeNeeds({ ...city, foodStock: 0 }, home), 'food');
  assert.equal(homeNeeds({ ...city, roads: [] }, home), 'road');
  assert.equal(homeNeeds(city, { ...home, level: 7 }), 'best');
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
  const well = { kind: 'well', x: 8, y: 2 };
  plain.buildings.push(well);
  fine.buildings.push(well);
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
  assert.equal(currentGoal(city).id, 'firstWell');
  city.built.well = 1;
  city.built.road = 1;
  city.population = 160;
  city.built.bathhouse = 1; // the choice: either one counts
  assert.deepEqual(advanceGoals(city), ['firstWell', 'firstRoad', 'people100', 'schoolOrBath', 'people150']);
  assert.equal(currentGoal(city).id, 'firstFarm');
  city.population = 600;
  city.built.farm = 1;
  city.built.school = 1;
  buildingOf(city, 'theater').workersAssigned = 8;
  assert.deepEqual(advanceGoals(city),
    ['firstFarm', 'theaterStaff', 'people200', 'firstSchool', 'firstBathhouse', 'people250']);
  assert.equal(currentGoal(city).id, 'firstLibrary');
  city.built.school = 1;
  city.built.library = 2;
  city.gameDay = 361;
  city.denarii = -1;
  assert.deepEqual(advanceGoals(city), ['firstLibrary', 'people300', 'people400', 'people500'],
    'winter in debt does not count');
  city.denarii = 5;
  assert.deepEqual(advanceGoals(city), ['firstWinter', 'people600']);
  // Year two keeps going: better houses, then the new buildings.
  assert.equal(currentGoal(city).id, 'fineHomes');
  city.residences.forEach((home) => { home.level = 7; home.residents = 20; });
  city.built['vegetable-farm'] = 1;
  city.built.school = 2;
  city.population = 1600;
  city.built['district-north'] = 1;
  city.denarii = 30000;
  advanceGoals(city);
  assert.equal(currentGoal(city).id, 'marble');
  city.stock.marble = 30;
  city.built.arch = 1;
  advanceGoals(city);
  assert.equal(currentGoal(city), null);
  assert.equal(goalsDone(city), GOALS.length);
});

test('the advisor reads the numbers and names the order that helps', () => {
  const city = createGameState();
  assert.deepEqual([adviceFor(city).key, adviceFor(city).order], ['firstHouse', 'housing']);
  city.residences.forEach((home) => { if (home.residents > 0) { home.level = 4; home.residents = 28; } }); // homes fine enough to wait for a well, then the market
  city.goalsMet.push('firstHouse');
  assert.deepEqual([adviceFor(city).key, adviceFor(city).order], ['firstWell', 'well']); // the opening step names itself (#164)
  city.buildings.push({ kind: 'well', x: 8, y: 2 });
  city.goalsMet.push('firstWell', 'firstRoad');
  city.built.road = 1;
  assert.equal(adviceFor(city).key, 'marketSoon');
  finishMarket(city);
  assert.equal(adviceFor(city).key, 'homesWaiting', 'the homes that well does not reach');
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
  city.residences.forEach((home) => { home.residents = home.capacity; });
  assert.deepEqual(adviceFor(city), { key: 'housingFull', params: { vacant: 0 }, order: 'housing' });
  city.population = 900;
  city.foodStock = 2400;
  city.buildings.push(...Array.from({ length: 3 }, () => ({ kind: 'wheat-farm', x: 0, y: 0 })));
  assert.deepEqual([adviceFor(city).key, adviceFor(city).order], ['homesWaiting', 'school']);
  city.residences.forEach((home) => { home.level = 1; }); // nothing waited for: the jobless come first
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
