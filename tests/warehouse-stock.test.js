'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { warehouseFillLevel, advanceWarehouseStock } = require('../src/warehouse-stock');

test('fill level thresholds at thirds', () => {
  assert.equal(warehouseFillLevel(0), 1);
  assert.equal(warehouseFillLevel(33), 1);
  assert.equal(warehouseFillLevel(34), 2);
  assert.equal(warehouseFillLevel(66), 2);
  assert.equal(warehouseFillLevel(67), 3);
  assert.equal(warehouseFillLevel(100), 3);
  assert.equal(warehouseFillLevel(150), 3);
});

test('production exceeds consumption, stock rises and level follows', () => {
  const r = advanceWarehouseStock(30, 2);
  assert.equal(r.stock, 36);
  assert.equal(r.fillLevel, 2);
  assert.equal(r.exported, 0);
});

test('export caravan drains near-full warehouse', () => {
  const r = advanceWarehouseStock(88, 1);
  assert.equal(r.exported, 45);
  assert.equal(r.stock, 46);
  assert.equal(r.fillLevel, 2);
});

test('stock clamps at zero when consumption wins', () => {
  const r = advanceWarehouseStock(2, 10, { productionPerDay: 1, consumptionPerDay: 5 });
  assert.equal(r.stock, 0);
  assert.equal(r.fillLevel, 1);
});

test('rejects invalid input', () => {
  assert.throws(() => warehouseFillLevel(NaN), RangeError);
  assert.throws(() => advanceWarehouseStock(10, -1), RangeError);
});
