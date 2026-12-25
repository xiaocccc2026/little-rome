import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/balance.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { soldInYear } from '../src/harbour.js';
import { translations } from '../src/i18n.js';
import { ROUTE_IDS, foodByRoad, openRoute, paveRoute, quotaOf, routePlan, settleRoutes, toggleRoute } from '../src/neighbours.js';
import { hasWon } from '../src/scenarios.js';
import { playCity } from './play-city.mjs';

const rich = (start) => Object.assign(createGameState(start), { denarii: 20000 });
const on = (city, day) => Object.assign(city, { gameDay: day });

test('a way costs its price once, and only when the money is there', () => {
  const city = createGameState();
  city.denarii = ROUTES.grain.cost - 1;
  assert.equal(openRoute(city, 'grain'), false);
  assert.equal(city.denarii, ROUTES.grain.cost - 1);
  city.denarii += 1;
  assert.equal(openRoute(city, 'grain'), true);
  assert.equal(city.denarii, 0);
  assert.equal(openRoute(city, 'grain'), false, 'not twice');
});

test('the carts trade once a month, on their day, and not while they are stopped', () => {
  const city = rich();
  assert.equal(settleRoutes(on(city, 26)), null, 'nobody comes unasked');
  openRoute(city, 'grain');
  assert.equal(settleRoutes(on(city, 55)), null);
  const [before, food] = [city.denarii, city.foodStock];
  const { net } = settleRoutes(on(city, 56));
  assert.equal(net, city.denarii - before);
  assert.equal(net, -(city.foodStock - food) / 10 * ROUTES.grain.price);
  assert.ok(net < 0);
  assert.equal(settleRoutes(on(city, 57)), null, 'once');
  assert.equal(foodByRoad(city), 600);
  toggleRoute(city, 'grain');
  assert.equal(foodByRoad(city), 0);
  assert.equal(settleRoutes(on(city, 86)), null);
});

test('they take only what the city can spare, pay or store; what is sold counts', () => {
  const city = rich('port');
  for (const id of ROUTE_IDS) openRoute(city, id);
  city.denarii = 0;
  city.stock.pottery = city.harbour.orders.pottery.keep + 7;
  const rows = Object.fromEntries(routePlan(city).map((row) => [row.id, row]));
  assert.equal(rows.hills.amount, 7);
  assert.equal(rows.hills.value, 21);
  assert.equal(rows.grain.value + rows.quarry.value >= -21, true, 'never into debt');
  settleRoutes(on(city, 26));
  assert.equal(soldInYear(city), 7);
  assert.equal(city.record.sold, 7);
  assert.ok(city.denarii >= 0);
  assert.equal(city.stock.pottery, city.harbour.orders.pottery.keep);
});

test('a save keeps the ways; one from before the neighbours opens with none and owes nothing', () => {
  const city = rich();
  openRoute(city, 'hills');
  assert.deepEqual(restoreCity(serializeCity(city)), city);
  const old = serializeCity(on(createGameState(), 400));
  delete old.routes;
  const back = restoreCity(old);
  assert.ok(ROUTE_IDS.every((id) => !back.routes.towns[id].open));
  openRoute(Object.assign(back, { denarii: 9000 }), 'grain');
  assert.equal(settleRoutes(back), null, 'not for the months behind it');
  const broken = serializeCity(city);
  delete broken.routes.towns.grain;
  assert.throws(() => restoreCity(broken));
});

test('the harbour town eats for eight years on the advisor\'s word, and ends as soon as before (#106)', () => {
  let [hungry, won] = [0, null];
  const { city } = playCity({ city: createGameState('port'), years: 8, onDay: (now, day) => {
    if (now.foodStock <= 0) hungry += 1;
    if (won === null && hasWon(now)) won = day;
  } });
  assert.ok(hungry <= 10, `${hungry} hungry days`);
  assert.ok(city.routes.towns.grain.on);
  assert.ok(Math.abs(won - 906) <= 90, `ended on day ${won}`); // 30.2 minutes in v0.2.89
});

test('every town has its words', () => {
  for (const words of Object.values(translations)) {
    for (const id of ROUTE_IDS) assert.ok(words[`town_${id}`]);
    for (const key of ['openRoute', 'saveForRoute', 'buyMoreWheat']) assert.ok(words[`advice_${key}`], key);
  }
});

test('a paved road costs twice the opening, once, and brings half as much again', () => {
  const city = rich();
  assert.equal(paveRoute(city, 'grain'), false, 'not before it is open');
  openRoute(city, 'grain');
  const before = city.denarii;
  assert.equal(paveRoute(city, 'grain'), true);
  assert.equal(before - city.denarii, ROUTES.grain.cost * 2);
  assert.equal(paveRoute(city, 'grain'), false, 'not twice');
  assert.equal(foodByRoad(city), 900);
  assert.equal(quotaOf(city, 'quarry'), ROUTES.quarry.quota);
  assert.deepEqual(restoreCity(serializeCity(city)), city);
  const old = serializeCity(city);
  delete old.routes.towns.grain.paved;
  assert.equal(restoreCity(old).routes.towns.grain.paved, false);
});
