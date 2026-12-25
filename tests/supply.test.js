import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRANARY_CAPACITY,
  WAREHOUSE_CAPACITY,
  WAREHOUSE_LOADS_PER_SLOT,
  PILE_LEVELS,
  createGranary,
  createWarehouse,
  createDock,
  createShipManifest,
  addStock,
  removeStock,
  getVisiblePileLevel,
  getStoragePileLevel,
  createCart,
  transferAtDock
} from '../src/supply.js';
import { WAREHOUSE_CAPACITY as CITY_WAREHOUSE } from '../src/warehouse-stock.js';

test('granaries accept food only and enforce shared capacity immutably', () => {
  const granary = createGranary({ wheat: 1200, vegetables: 200 });
  const stocked = addStock(granary, 'fruit', 1000);

  assert.equal(granary.inventory.fruit, undefined);
  assert.equal(stocked.inventory.fruit, 1000);
  assert.equal(GRANARY_CAPACITY, 2400);
  assert.throws(() => addStock(stocked, 'meat', 201), /capacity exceeded/);
  assert.throws(() => addStock(granary, 'pottery', 1), /cannot be stored/);
});

test('warehouses accept goods in up to four stacks, as much as the warehouse on the map', () => {
  const full = createWarehouse({
    wine: 25, oil: 25, iron: 25, marble: 25
  });

  assert.equal(WAREHOUSE_CAPACITY, CITY_WAREHOUSE);
  assert.equal(full.inventory.wine, WAREHOUSE_LOADS_PER_SLOT);
  assert.throws(() => addStock(full, 'pottery', 1), /storage spaces/);
  assert.throws(() => addStock(full, 'wine', 1), /stack capacity/);
  assert.throws(() => createWarehouse({ wheat: 1 }), /not valid goods/);
});

test('stock can be removed without mutating its original store', () => {
  const warehouse = createWarehouse({ pottery: 3 });
  const remainder = removeStock(warehouse, 'pottery', 2);

  assert.equal(warehouse.inventory.pottery, 3);
  assert.equal(remainder.inventory.pottery, 1);
  assert.throws(() => removeStock(remainder, 'pottery', 2), /Insufficient pottery/);
});

test('visible pile levels represent empty, one-third, half, and full stock', () => {
  assert.equal(getVisiblePileLevel(0, 100), PILE_LEVELS.EMPTY);
  assert.equal(getVisiblePileLevel(1, 100), PILE_LEVELS.ONE_THIRD);
  assert.equal(getVisiblePileLevel(49, 100), PILE_LEVELS.ONE_THIRD);
  assert.equal(getVisiblePileLevel(50, 100), PILE_LEVELS.HALF);
  assert.equal(getVisiblePileLevel(99, 100), PILE_LEVELS.HALF);
  assert.equal(getVisiblePileLevel(100, 100), PILE_LEVELS.FULL);
  assert.equal(getStoragePileLevel(createWarehouse({ oil: 13 }), 'oil'), PILE_LEVELS.HALF);
  assert.throws(() => getVisiblePileLevel(1, 0), /capacity/);
});

test('carts expose distinct food and goods cargo types and units', () => {
  assert.deepEqual(createCart('wheat', 800).cargo, {
    type: 'food', resource: 'wheat', amount: 800, unit: 'units'
  });
  assert.deepEqual(createCart('pottery', 1).cargo, {
    type: 'goods', resource: 'pottery', amount: 1, unit: 'loads'
  });
});

test('dock transfers goods directly between warehouse and ship without dock storage', () => {
  const dock = createDock();
  const warehouse = createWarehouse({ wine: 3 });
  const ship = createShipManifest();
  const outbound = transferAtDock(dock, warehouse, ship, 'wine', 2);

  assert.deepEqual(outbound.from.inventory, { wine: 1 });
  assert.deepEqual(outbound.to.inventory, { wine: 2 });
  assert.equal(outbound.transferred, 2);
  assert.deepEqual(dock, { type: 'dock' });
  assert.equal('inventory' in dock, false);

  const inbound = transferAtDock(dock, outbound.to, outbound.from, 'wine', 1);
  assert.deepEqual(inbound.from.inventory, { wine: 1 });
  assert.deepEqual(inbound.to.inventory, { wine: 2 });
});

test('dock transfers reject invalid endpoints and leave inputs unchanged on failure', () => {
  const dock = createDock();
  const warehouse = createWarehouse({ weapons: 1 });
  const ship = createShipManifest();

  assert.throws(() => transferAtDock(dock, warehouse, ship, 'weapons', 2), /Insufficient/);
  assert.deepEqual(warehouse.inventory, { weapons: 1 });
  assert.throws(() => transferAtDock(dock, warehouse, createGranary(), 'weapons', 1), /warehouse and one ship/);
  assert.throws(() => transferAtDock(dock, warehouse, ship, 'wheat', 1), /goods only/);
});
