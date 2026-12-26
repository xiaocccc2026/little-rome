import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { CHAINS, chainOf } from '../src/chains.js';
import { translations } from '../src/i18n.js';
import { buildingOf, createGameState } from '../src/game-state.js';
import { settleShip, tradePlan } from '../src/harbour.js';
import { ORDER_KINDS, advanceProject, completeProject, placeOrder, planAt, planOrder } from '../src/orders.js';
import { SHELVES } from '../src/warehouse-stock.js';
import {
  BATCH, BATCH_DAYS, HANDS, LOAD, PILE, STARTING_CLAY, advanceWorkshops, cartPath, handsIn, nextWorks, worksState
} from '../src/workshops.js';
import { playCity } from './play-city.mjs';

const build = (city, kind) => {
  city.denarii += 1000;
  const { plan, reason } = planOrder(city, kind);
  assert.ok(plan, `${kind}: ${reason}`);
  const { project } = placeOrder(city, plan);
  while (!advanceProject(project, 3, 10));
  return completeProject(city, project);
};
const run = (city, days, step = 0.25, each = () => {}) => {
  for (let day = 0; day < days; day += step) {
    advanceWorkshops(city, step);
    each();
  }
};
// Nobody uses the goods up, so every load can be counted.
const quiet = () => {
  const city = createGameState();
  city.population = 186; // hands enough for every works at once
  city.residences.forEach((home) => { home.level = 0; });
  city.stock.pottery = 0;
  return city;
};
// All loads of one chain, wherever they are.
const loads = (city, { good, raw }) => city.stock[good]
  + city.deliveries.filter((cart) => cart.good === good || cart.good === raw).reduce((sum, { amount }) => sum + amount, 0)
  + city.buildings.filter(({ kind }) => chainOf(kind)?.good === good)
    .reduce((sum, { store = 0, raw: waiting = 0, made = 0, batch = null }) => sum + store + waiting + made + (batch === null ? 0 : BATCH), 0);

test('every load that goes in comes out, and none twice', () => {
  const city = quiet();
  build(city, 'clay-pit');
  build(city, 'oil-press');
  build(city, 'olive-farm');
  build(city, 'winery');
  let dug = 0;
  for (let day = 0; day < 200; day += 0.25) {
    const before = CHAINS.map((chain) => loads(city, chain));
    const working = CHAINS.map(({ site }) => city.buildings.filter(({ kind, store }) => kind === site && store < PILE).length);
    advanceWorkshops(city, 0.25);
    CHAINS.forEach((chain, index) => {
      const grown = loads(city, chain) - before[index];
      assert.ok(grown >= -1e-9 && grown <= working[index] * 0.25 + 1e-9, `${chain.good} on day ${day}: ${grown}`);
      dug += grown;
    });
    for (const amount of [...Object.values(city.stock), ...city.buildings.flatMap(({ store = 0, raw = 0, made = 0 }) => [store, raw, made])]) {
      assert.ok(amount >= 0 && amount <= SHELVES.marble);
    }
  }
  assert.ok(dug > 60);
  for (const { good } of CHAINS) assert.equal(city.stock[good], SHELVES[good], `${good} fills its shelf`);
});

test('no raw goods: the workshop stops, and goes on when they come', () => {
  const city = quiet();
  const workshop = buildingOf(city, 'workshop');
  assert.equal(workshop.raw, STARTING_CLAY);
  run(city, 40);
  assert.equal(worksState(city, workshop), 'raw');
  assert.equal(city.stock.pottery, STARTING_CLAY);
  build(city, 'clay-pit');
  run(city, 40);
  assert.ok(city.stock.pottery > STARTING_CLAY);
});

test('nobody to work: it stops, half the hands work half as fast', () => {
  const city = quiet();
  const workshop = buildingOf(city, 'workshop');
  city.population = 8;
  assert.equal(worksState(city, workshop), 'hands');
  run(city, 20);
  assert.deepEqual([workshop.raw, workshop.batch, workshop.made], [STARTING_CLAY, null, 0]);
  city.population = HANDS;
  advanceWorkshops(city, 1);
  assert.equal(workshop.batch, BATCH_DAYS - 0.5);
  city.population = 186;
  assert.equal(worksState(city, workshop), 'working');
  run(city, 20);
  assert.ok(city.stock.pottery > 0);
});

test('a full warehouse stops the workshop until something is sold', () => {
  const city = quiet();
  city.stock.pottery = SHELVES.pottery;
  build(city, 'clay-pit');
  run(city, 60);
  const workshop = buildingOf(city, 'workshop');
  const pit = buildingOf(city, 'clay-pit');
  assert.equal(worksState(city, workshop), 'full');
  assert.equal(worksState(city, pit), 'full');
  assert.deepEqual([workshop.made, workshop.raw, pit.store], [PILE, PILE, PILE]);
  city.stock.pottery = 0;
  run(city, 20);
  assert.ok(city.stock.pottery >= LOAD);
  assert.notEqual(worksState(city, workshop), 'full');
});

test('a site nobody has a workshop for waits; a burnt one does nothing', () => {
  const city = quiet();
  build(city, 'olive-farm');
  run(city, 30);
  const farm = buildingOf(city, 'olive-farm');
  assert.deepEqual([worksState(city, farm), farm.store, city.deliveries.length], ['noWorkshop', PILE, 0]);
  const press = build(city, 'oil-press');
  press.fire = { day: 1, until: 9 };
  run(city, 10);
  assert.deepEqual([worksState(city, press), press.raw], ['fire', 0]);
  delete press.fire;
  run(city, 40);
  assert.ok(city.stock.oil > 0);
});

test('a cart whose workshop is gone goes to another, or is lost', () => {
  const city = quiet();
  const press = build(city, 'oil-press');
  build(city, 'olive-farm');
  while (!city.deliveries.length) advanceWorkshops(city, 0.25);
  const other = build(city, 'oil-press');
  city.buildings.splice(city.buildings.indexOf(press), 1);
  run(city, 30);
  assert.ok(other.raw + other.made + city.stock.oil > 0);
  city.buildings.splice(city.buildings.indexOf(other), 1);
  run(city, 30);
  assert.equal(city.deliveries.length, 0);
});

test('a batch half done and a cart on its way are the same after opening again', () => {
  const city = quiet();
  build(city, 'clay-pit');
  run(city, 9.5);
  assert.ok(city.deliveries.length > 0 && buildingOf(city, 'workshop').batch > 0);
  const again = restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
  assert.deepEqual(again.deliveries, city.deliveries);
  for (const each of [city, again]) run(each, 25);
  assert.deepEqual(again.buildings, city.buildings);
  assert.deepEqual(again.stock, city.stock);
});

test('a save from v0.2.68 gets its workshop going and keeps its stock', () => {
  const saved = JSON.parse(JSON.stringify(serializeCity(createGameState())));
  delete saved.deliveries;
  saved.stock = { pottery: 40, wine: 20, marble: 3 };
  delete saved.harbour.orders.oil;
  for (const good of ['pottery', 'wine']) delete saved.harbour.orders[good].keep;
  for (const building of saved.buildings) for (const key of ['raw', 'batch', 'made', 'store']) delete building[key];
  const city = restoreCity(saved);
  assert.deepEqual(city.stock, { pottery: 40, oil: 0, wine: 20, marble: 3 });
  assert.equal(buildingOf(city, 'workshop').raw, STARTING_CLAY);
  assert.equal(buildingOf(city, 'vineyard').store, 0);
  assert.ok(city.harbour.orders.pottery.keep > 0 && city.harbour.orders.oil);
  const broken = JSON.parse(JSON.stringify(serializeCity(city)));
  broken.deliveries = [{ good: 'gold', amount: 5 }];
  assert.throws(() => restoreCity(broken), /workshops/);
});

test('the ship leaves what the player keeps for the city', () => {
  const city = createGameState();
  city.stock.pottery = 30;
  Object.assign(city.harbour.orders.pottery, { on: true, amount: 30, keep: 20 });
  assert.equal(tradePlan(city).rows.find(({ good }) => good === 'pottery').amount, 10);
  city.elapsedGameSeconds = 25 * 2;
  city.harbour.paidMonth = -1;
  settleShip(city);
  assert.equal(city.stock.pottery, 20);
});

test('clay by the river, workshops on either side of the wall, carts by road', () => {
  const city = createGameState();
  assert.equal(planAt(city, 'clay-pit', 20, 4).reason, 'shore');
  assert.ok(planAt(city, 'oil-press', 13, 9).plan ?? planOrder(city, 'oil-press').plan);
  const press = build(city, 'oil-press');
  assert.ok(press.x > 18 || press.y > 12 || press.x < -4 || press.y < -4, 'the city suggests ground outside');
  const farm = build(city, 'olive-farm');
  const path = cartPath(city, farm, press);
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  path.forEach(([x, y], index) => {
    assert.ok(roads.has(`${x},${y}`));
    if (index) assert.equal(Math.abs(x - path[index - 1][0]) + Math.abs(y - path[index - 1][1]), 1);
  });
});

test('every order has its words, also when it cannot be placed', () => {
  for (const words of Object.values(translations)) {
    for (const kind of ORDER_KINDS) {
      assert.ok(words[kind] && words[`built_${kind}`] && words[`orderNoSpot_${kind}`], kind);
    }
    for (const { raw, good, site, workshop } of CHAINS) {
      assert.ok([`good_${raw}`, `good_${good}`, `label_${good}`, `label_${site}`, `label_${workshop}`].every((key) => words[key]), good);
    }
    for (const state of ['working', 'hands', 'full', 'fire']) assert.ok(words[`works_${state}`] && words[`site_${state}`]);
    assert.ok(words.works_raw && words.site_noWorkshop && words.spot_shore && words.advice_goodsWaiting);
  }
});

test('following the advisor for five years: three chains, work and money', () => {
  const chains = new Map();
  let least = Infinity;
  const { city, seen } = playCity({
    years: 5, answer: (card) => card.options?.at(-1)?.id,
    onDay: (now, day) => {
      least = Math.min(least, now.denarii);
      for (const { good, site, workshop } of CHAINS) {
        if (!chains.has(good) && buildingOf(now, site) && buildingOf(now, workshop)) chains.set(good, day);
      }
    }
  });
  assert.ok(chains.get('pottery') <= 360 && chains.size === 3, JSON.stringify([...chains])); // the small start (#164) needs pottery later
  assert.equal(nextWorks(city), null, `chains ${JSON.stringify([...chains])}`);
  assert.ok(seen.maxUnemployment <= 0.2, `unemployment ${seen.maxUnemployment}`);
  assert.ok(least >= 0, `money ${least}`);
  assert.deepEqual(seen.unbuildableAdvice, []);
  assert.ok(city.population >= 1350, `population ${city.population}`);
  assert.ok([...handsIn(city).values()].every((hands) => hands === HANDS));
});
