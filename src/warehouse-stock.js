'use strict';
// Warehouse live stock: workshop production in, market consumption out,
// periodic export caravan when nearly full. Pure functions; index.html
// mirrors this logic inline (standalone page, no module imports).
const WAREHOUSE_CAPACITY = 100;
const WAREHOUSE_EXPORT_THRESHOLD = 90;
const WAREHOUSE_EXPORT_AMOUNT = 45;

function warehouseFillLevel(stock, capacity = WAREHOUSE_CAPACITY) {
  if (!Number.isFinite(stock) || !Number.isFinite(capacity) || capacity <= 0) {
    throw new RangeError('stock/capacity must be finite, capacity > 0');
  }
  const rate = Math.min(1, Math.max(0, stock / capacity));
  if (rate < 1 / 3) return 1;
  if (rate <= 2 / 3) return 2;
  return 3;
}

function advanceWarehouseStock(stock, days, rates = {}) {
  const production = rates.productionPerDay ?? 8;
  const consumption = rates.consumptionPerDay ?? 5;
  const capacity = rates.capacity ?? WAREHOUSE_CAPACITY;
  if (![stock, days, production, consumption].every(Number.isFinite) || days < 0) {
    throw new RangeError('stock, days and rates must be finite, days >= 0');
  }
  let next = stock + (production - consumption) * days;
  let exported = 0;
  if (next >= WAREHOUSE_EXPORT_THRESHOLD) {
    exported = WAREHOUSE_EXPORT_AMOUNT;
    next -= exported;
  }
  next = Math.min(capacity, Math.max(0, next));
  return { stock: next, exported, fillLevel: warehouseFillLevel(next, capacity) };
}

module.exports = {
  WAREHOUSE_CAPACITY, WAREHOUSE_EXPORT_THRESHOLD, WAREHOUSE_EXPORT_AMOUNT,
  warehouseFillLevel, advanceWarehouseStock
};
