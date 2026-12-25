import test from 'node:test';
import assert from 'node:assert/strict';
import { SHELVES, WAREHOUSE_CAPACITY, roomFor, startingStock, totalStock, warehouseFillLevel } from '../src/warehouse-stock.js';

test('fill level thresholds at thirds', () => {
  for (const [stock, level] of [[0, 1], [33, 1], [34, 2], [66, 2], [67, 3], [100, 3], [150, 3]]) {
    assert.equal(warehouseFillLevel(stock), level);
  }
  assert.throws(() => warehouseFillLevel(NaN), RangeError);
});

test('each good has its own shelf, and the shelves fill the warehouse', () => {
  assert.equal(Object.values(SHELVES).reduce((a, b) => a + b), WAREHOUSE_CAPACITY);
  assert.deepEqual(Object.keys(startingStock()).sort(), Object.keys(SHELVES).sort());
  assert.equal(roomFor({ pottery: 29, oil: 0, wine: 0, marble: 40 }, 'pottery'), 1);
  // A save from before the shelves may hold more jars. They stay.
  const old = { pottery: 88, oil: 0, wine: 0, marble: 0 };
  assert.equal(roomFor(old, 'pottery'), 0);
  assert.equal(roomFor(old, 'marble'), WAREHOUSE_CAPACITY - totalStock(old));
});
