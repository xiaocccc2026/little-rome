import test from 'node:test';
import assert from 'node:assert/strict';
import { GROW_SHARE } from '../src/balance.js';
import { DISTRICTS, plannedFor } from '../src/districts.js';
import { createGameState, foodPerMonth, unemploymentRate } from '../src/game-state.js';
import { adviceFor } from '../src/guidance.js';
import { growthStep, homeNeeds } from '../src/housing.js';
import { translations } from '../src/i18n.js';
import { completeProject, orderChoices, placeOrder, planOrder } from '../src/orders.js';
import { SCENARIO_IDS, hasWon } from '../src/scenarios.js';
import { playCity } from './play-city.mjs';

// Cities that started slowly, and advice that led nowhere (#104, #105).
function playToTheEnd(id, most, { idle = 0, ...play } = {}) {
  const city = createGameState(id);
  if (idle) playCity({ city, years: idle, act: () => true });
  let years = idle;
  for (; years < most && !hasWon(city); years += 1) playCity({ city, years: 1, ...play });
  return { city, years };
}

for (const id of SCENARIO_IDS) {
  test(`${id}: two years of nothing, then the advisor, and the last goal within eight`, () => {
    const { city } = playToTheEnd(id, 8, { idle: 2 });
    assert.ok(hasWon(city), `stopped after ${city.goalsMet.at(-1)}`);
    assert.ok(city.denarii >= 0 && city.foodStock > 0);
  });
}

test('port, one order every two months: oil and wine are sold, and the last goal comes within six years', () => {
  const { city } = playToTheEnd('port', 6, { every: 60 });
  assert.ok(hasWon(city), `stopped after ${city.goalsMet.at(-1)}`);
  assert.ok(city.harbour.orders.oil.on && city.harbour.orders.wine.on);
});

test('the more homes are ready, the more grow at once; a festival still doubles it', () => {
  const ready = (count) => {
    const city = createGameState();
    city.residences.forEach((home) => { home.residents = 0; });
    const homes = city.residences.filter((home) => homeNeeds(city, { ...home, level: 0, residents: 28 }) === null);
    while (homes.length < count) {
      homes.push({ ...homes[0], id: `more-${homes.length}` });
      city.residences.push(homes.at(-1));
    }
    homes.slice(0, count).forEach((home) => { Object.assign(home, { level: 0, residents: 28 }); });
    return city;
  };
  const grown = (count, most) => growthStep(ready(count), most).length;
  assert.deepEqual([grown(1), grown(GROW_SHARE), grown(2 * GROW_SHARE), grown(3 * GROW_SHARE + 1)], [1, 1, 2, 3]);
  assert.deepEqual([grown(GROW_SHARE, 2), grown(2 * GROW_SHARE, 2)], [2, 4]);
  const hungry = ready(3 * GROW_SHARE);
  hungry.residences.forEach((home) => { home.level = 2; });
  hungry.foodStock = 0;
  assert.deepEqual(growthStep(hungry).map(({ change }) => change), [-1], 'hunger is no faster than it was');
});

test('goods nobody sells yet come before work for the jobless, and only once', () => {
  const city = createGameState('port');
  city.population = 900;
  city.foodStock = 2400;
  assert.ok(unemploymentRate(city) > 0.2);
  city.stock.oil = 20;
  assert.deepEqual(adviceFor(city).trade, { good: 'oil', amount: 15, sell: true });
  city.harbour.orders.oil.on = true;
  assert.notEqual(adviceFor(city).key, 'sellGoods');
});

test('the goal is a house and there is money for it: said even while many have no work', () => {
  const city = createGameState();
  city.goalsMet.push('firstWell');
  city.population = 900;
  city.foodStock = 2400;
  city.buildings.push(...Array.from({ length: 3 }, () => ({ kind: 'wheat-farm', x: 0, y: 0 })));
  const { key, order, turn } = adviceFor(city);
  assert.deepEqual([key, order], ['goalNext', 'housing']);
  placeOrder(city, planOrder(city, order, turn).plan);
  assert.notEqual(adviceFor(city).key, 'goalNext', 'one is enough');
});

// A farm on the ground of the north, and a city that wants to grow there.
function farmInTheWay() {
  const city = createGameState();
  city.denarii = 9000;
  city.goalsMet.push(...['firstWell', 'firstHouse', 'people250', 'firstFarm', 'theaterStaff', 'firstSchool', 'firstBathhouse', 'people400',
    'people500', 'firstLibrary', 'firstWinter', 'fineHomes', 'people650', 'people750', 'vegetableFarm', 'people850', 'secondSchool',
    'people950', 'people1000', 'secondLibrary']);
  for (let y = 2; y >= -12; y -= 1) if (!city.roads.some((road) => road.x === 19 && road.y === y)) city.roads.push({ x: 19, y });
  city.roads.push({ x: 18, y: -8 }, { x: 17, y: -8 });
  const { box } = DISTRICTS['district-north'];
  const spot = orderChoices(city, 'farm').find(({ tiles }) => tiles.some(([x, y]) => x < box.east && y > box.north && y < box.south));
  placeOrder(city, spot);
  completeProject(city, city.projects[0]);
  city.foodStock = 2400;
  return city;
}
const eats = (city, rations) => { city.population = rations * 2; };

test('a farm the city lives on is not pulled down: another one first, away from the walls to come', () => {
  const city = farmInTheWay();
  const { produced } = foodPerMonth(city);
  eats(city, produced); // just enough
  const { key, order, turn, demolish } = adviceFor(city);
  assert.deepEqual([key, order, demolish], ['farmFirst', 'farm', undefined]);
  for (const words of Object.values(translations)) assert.match(words.advice_farmFirst, /\{building\}/);
  const { plan } = planOrder(city, order, turn);
  assert.ok(plan.tiles.every(([x, y]) => !plannedFor(city, x, y)));
  const { project } = placeOrder(city, plan);
  assert.ok(!['farmFirst', 'districtFarm'].includes(adviceFor(city).key), 'one under way is enough, and nothing goes before it stands');
  completeProject(city, project);
  assert.equal(adviceFor(city).key, 'districtFarm');
});

test('a farm nobody needs may go, and wheat by ship counts as food', () => {
  const city = farmInTheWay();
  const { produced } = foodPerMonth(city);
  eats(city, produced - 160);
  assert.equal(adviceFor(city).key, 'districtFarm');
  eats(city, produced);
  Object.assign(city.harbour.orders.wheat, { on: true, amount: 16 });
  assert.equal(adviceFor(city).key, 'districtFarm');
  city.harbour.orders.wheat.amount = 15;
  assert.equal(adviceFor(city).key, 'farmFirst');
});
