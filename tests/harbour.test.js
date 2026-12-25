import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { GRANARY_CAPACITY, SECONDS_PER_DAY, createGameState } from '../src/game-state.js';
import {
  RATIONS_PER_SACK, SHIP_DAYS, cartHasLoad, quayPiles, settleShip, shipAt, shipLoaded, tradePlan
} from '../src/harbour.js';
import { takenTiles } from '../src/orders.js';
import { QUAY } from '../src/city-art.js';
import { GOODS } from '../src/trade.js';
import { WAREHOUSE_CAPACITY, advanceWarehouseStock, totalStock } from '../src/warehouse-stock.js';
import { playCity } from './play-city.mjs';

const onDay = (city, day) => {
  city.elapsedGameSeconds = day * SECONDS_PER_DAY;
  city.gameDay = Math.floor(day) + 1;
  return city;
};
const order = (city, orders) => {
  for (const [good, amount] of Object.entries(orders)) city.harbour.orders[good] = { on: amount > 0, amount };
  return city;
};
const row = (city, good) => tradePlan(city).rows.find((item) => item.good === good);
const reopened = (city) => restoreCity(serializeCity(city));

test('one ship a month: it sails in, lies at the dock for days and leaves', () => {
  const city = createGameState();
  const phases = [];
  for (let day = 0; day < 60; day += 0.5) {
    const { phase, at } = shipAt(onDay(city, day));
    assert.ok(at >= 0 && at <= 1);
    if (phases.at(-1) !== phase) phases.push(phase);
  }
  assert.deepEqual(phases, ['away', 'in', 'docked', 'out', 'away', 'in', 'docked', 'out', 'away']);
  assert.ok(SHIP_DAYS.out - SHIP_DAYS.docked >= 3);
  assert.equal(shipAt(onDay(city, 5)).days, SHIP_DAYS.docked - 5);
  assert.equal(shipAt(onDay(city, 25)).days, 30 + SHIP_DAYS.docked - 25);
  assert.equal(shipAt(onDay(city, SHIP_DAYS.docked)).days, SHIP_DAYS.out - SHIP_DAYS.docked);
});

test('money and goods add up, and move once, when the ship leaves', () => {
  const city = order(createGameState(), { pottery: 20, wine: 10, wheat: 30, marble: 4 });
  city.stock = { pottery: 32.5, wine: 6.8, marble: 2 };
  onDay(city, SHIP_DAYS.out - 0.01);
  assert.equal(settleShip(city), null);
  const before = structuredClone(city);
  const done = settleShip(onDay(city, SHIP_DAYS.out));
  assert.deepEqual(done.amounts, { pottery: 20, wine: 6, wheat: 30, marble: 4 });
  assert.equal(done.income, 20 * 2 + 6 * 4);
  assert.equal(done.spending, 30 * 4 + 4 * 15);
  assert.equal(city.denarii, before.denarii + done.income - done.spending);
  assert.equal(city.stock.pottery, 12.5);
  assert.ok(Math.abs(city.stock.wine - 0.8) < 1e-9);
  assert.equal(city.stock.marble, 6);
  assert.equal(city.foodStock, before.foodStock + 30 * RATIONS_PER_SACK);
  const after = structuredClone(city);
  assert.equal(settleShip(onDay(city, SHIP_DAYS.out + 5)), null);
  assert.equal(settleShip(onDay(city, 30 + SHIP_DAYS.out - 1)), null);
  assert.deepEqual([city.denarii, city.stock], [after.denarii, after.stock]);
  assert.ok(settleShip(onDay(city, 30 + SHIP_DAYS.out)));
});

test('nobody sells more than there is, or buys more than money and room allow', () => {
  const city = order(createGameState(), { pottery: 30, wheat: 40, marble: 10 });
  city.stock = { pottery: 12.9, wine: 0, marble: 0 };
  assert.deepEqual([row(city, 'pottery').amount, row(city, 'pottery').limit], [12, 'stock']);
  city.foodStock = GRANARY_CAPACITY - 55;
  assert.deepEqual([row(city, 'wheat').amount, row(city, 'wheat').limit], [5, 'granary']);
  city.stock.marble = 37;
  assert.deepEqual([row(city, 'marble').amount, row(city, 'marble').limit], [3, 'warehouse']);

  Object.assign(city, { denarii: 40, foodStock: 0, stock: { pottery: 10, wine: 0, marble: 0 } });
  // 40 and the 20 from the jars buy fifteen sacks, and then no marble.
  assert.deepEqual([row(city, 'wheat').amount, row(city, 'wheat').limit], [15, 'money']);
  assert.deepEqual([row(city, 'marble').amount, row(city, 'marble').limit], [0, 'money']);
  settleShip(onDay(city, SHIP_DAYS.out));
  assert.equal(city.denarii, 0);

  city.denarii = -80;
  city.stock.pottery = 30;
  assert.equal(row(city, 'wheat').amount, 15);
  assert.ok(tradePlan(city).spending <= tradePlan(city).income);
});

test('stock stays whole and within the warehouse over years of trade', () => {
  const city = order(createGameState(), { pottery: 30, wine: 15, wheat: 40, marble: 10 });
  for (let day = 1; day <= 720; day += 1) {
    onDay(city, day);
    city.stock = advanceWarehouseStock(city.stock, 1);
    city.denarii += 5;
    city.foodStock = Math.max(0, city.foodStock - 10);
    settleShip(city);
    assert.ok(totalStock(city.stock) <= WAREHOUSE_CAPACITY + 1e-9);
    assert.ok(Object.values(city.stock).every((amount) => amount >= 0));
    assert.ok(city.denarii >= 0 && Number.isInteger(city.denarii));
    assert.ok(city.foodStock <= GRANARY_CAPACITY);
  }
});

test('left alone for three years, the ships bring in at most 30% of the tax', () => {
  let tax = 0;
  let sales = 0;
  let ships = 0;
  const { seen } = playCity({
    onDay: (city, day) => {
      onDay(city, day - 1);
      city.stock = advanceWarehouseStock(city.stock, 1);
      const traded = settleShip(city);
      if (traded) {
        ships += 1;
        sales += traded.income;
        assert.equal(traded.spending, 0);
      }
      if (day % 30 === 0) tax += city.lastSettlement.taxRevenue;
    }
  });
  assert.equal(ships, 36);
  assert.ok(sales > 0 && sales <= tax * 0.3, `sales ${sales}, tax ${Math.round(tax)}`);
  assert.ok(seen.maxUnemployment <= 0.2);
});

test('a save made with the ship at the dock opens the same, and pays once', () => {
  const city = order(onDay(createGameState(), SHIP_DAYS.docked + 3), { pottery: 15, marble: 3 });
  const open = reopened(city);
  assert.deepEqual(open, city);
  assert.deepEqual(shipAt(open), shipAt(city));
  assert.equal(shipAt(open).phase, 'docked');
  assert.deepEqual(open.harbour.orders.marble, { on: true, amount: 3 });
  assert.equal(settleShip(open), null);
  assert.ok(settleShip(onDay(open, SHIP_DAYS.out)));
  const again = reopened(open);
  assert.equal(settleShip(again), null);
  assert.deepEqual(again, open);
});

test('older saves: the one stock number is pottery, and no ship is owed', () => {
  const saved = serializeCity(onDay(createGameState(), 200));
  delete saved.stock;
  delete saved.harbour;
  saved.warehouseStock = 71.5;
  const open = restoreCity(saved);
  assert.deepEqual(open.stock, { pottery: 71.5, wine: 0, marble: 0 });
  assert.ok(!('warehouseStock' in open));
  assert.deepEqual(open.harbour.orders, createGameState().harbour.orders);
  assert.equal(settleShip(open), null);
  assert.deepEqual(reopened(open), open);
  assert.throws(() => restoreCity({ ...saved, warehouseStock: null }), /stock/);

  const oldest = restoreCity({ funds: 900, population: 200, speed: 1, paused: false, gameDay: 86, warehouseStock: 55 });
  assert.equal(oldest.stock.pottery, 55);
  assert.equal(settleShip(oldest), null);
});

test('a save with a broken trade sheet is refused', () => {
  for (const spoil of [
    (saved) => { saved.harbour.orders.wheat.amount = 999; },
    (saved) => { saved.harbour.orders.wine = null; },
    (saved) => { saved.harbour.paidMonth = null; },
    (saved) => { saved.stock.marble = -1; }
  ]) {
    const saved = serializeCity(createGameState());
    spoil(saved);
    assert.throws(() => restoreCity(saved), /harbour|stock/);
  }
});

test('goods wait on the quay, are loaded, and what was bought comes ashore', () => {
  const city = order(createGameState(), { pottery: 30, marble: 10 });
  city.stock.pottery = 40;
  const at = (day) => quayPiles(onDay(city, day));
  assert.deepEqual(at(1), { pottery: 0, wine: 0, wheat: 0, marble: 0 });
  assert.deepEqual(at(SHIP_DAYS.docked + 1), { pottery: 3, wine: 0, wheat: 0, marble: 0 });
  assert.ok(shipLoaded(city));
  assert.deepEqual(at(SHIP_DAYS.out - 1), { pottery: 0, wine: 0, wheat: 0, marble: 3 });
  settleShip(onDay(city, SHIP_DAYS.out));
  assert.equal(at(SHIP_DAYS.out + 1).marble, 3);
  assert.equal(at(SHIP_DAYS.away).marble, 0);
  // Nothing is ever built where the goods wait.
  const taken = takenTiles(createGameState());
  for (const tile of Object.values(QUAY)) assert.ok(taken.has(String(tile)));
  assert.deepEqual(Object.keys(QUAY).sort(), Object.keys(GOODS).sort());
});

test('carts carry something only when there is something to carry', () => {
  const city = createGameState();
  const carts = () => ['pottery', 'wine', 'wheat', 'marble'].map((good) => cartHasLoad(city, { good }));
  assert.deepEqual(carts(), [true, true, true, false]);
  city.stock = { pottery: 40, wine: 20, marble: 5 };
  city.foodStock = GRANARY_CAPACITY;
  city.harbour.last = { amounts: { marble: 5 }, income: 0, spending: 75, net: -75 };
  assert.deepEqual(carts(), [false, false, false, true]);
});
