import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHELVES, WAREHOUSE_CAPACITY, advanceWarehouseStock, roomFor, totalStock, warehouseFillLevel
} from '../src/warehouse-stock.js';

test('fill level thresholds at thirds', () => {
  assert.equal(warehouseFillLevel(0), 1);
  assert.equal(warehouseFillLevel(33), 1);
  assert.equal(warehouseFillLevel(34), 2);
  assert.equal(warehouseFillLevel(66), 2);
  assert.equal(warehouseFillLevel(67), 3);
  assert.equal(warehouseFillLevel(100), 3);
  assert.equal(warehouseFillLevel(150), 3);
});

test('the workshop outpaces the market, and the vineyard adds wine', () => {
  const before = { pottery: 30, wine: 0, marble: 7 };
  assert.deepEqual(advanceWarehouseStock(before, 2), { pottery: 36, wine: 1.4, marble: 7 });
  assert.deepEqual(before, { pottery: 30, wine: 0, marble: 7 });
});

test('a full shelf stops the work; nothing disappears by itself', () => {
  assert.equal(Object.values(SHELVES).reduce((a, b) => a + b), WAREHOUSE_CAPACITY);
  const full = advanceWarehouseStock({ pottery: 39, wine: 19.9, marble: 40 }, 300);
  for (const [good, amount] of Object.entries(full)) assert.ok(Math.abs(amount - SHELVES[good]) < 1e-9, good);
  // A save from before the shelves may hold more jars. They stay.
  const old = advanceWarehouseStock({ pottery: 88, wine: 0, marble: 0 }, 300);
  assert.equal(old.pottery, 88);
  assert.ok(totalStock(old) <= WAREHOUSE_CAPACITY);
  assert.equal(roomFor(old, 'pottery'), 0);
});

test('stock never goes below zero', () => {
  const rates = { perDay: { pottery: 1, wine: 0, marble: 0 }, usedPerDay: { pottery: 5, wine: 0, marble: 0 } };
  assert.equal(advanceWarehouseStock({ pottery: 2, wine: 0, marble: 0 }, 10, rates).pottery, 0);
});

test('rejects invalid input', () => {
  assert.throws(() => warehouseFillLevel(NaN), RangeError);
  assert.throws(() => advanceWarehouseStock({ pottery: 1, wine: 0, marble: 0 }, -1), RangeError);
  assert.throws(() => advanceWarehouseStock(10, 1), RangeError);
});
