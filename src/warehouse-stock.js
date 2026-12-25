// What lies in the warehouse, good by good (#42). The pottery workshop
// brings jars in and the market uses some up; the vineyard sends wine;
// marble only comes by ship (src/harbour.js). Nothing leaves by itself:
// a full shelf just stops the workshop. Pure functions.
const WAREHOUSE_CAPACITY = 100;
// Each good has its own shelf, so jars never crowd out the marble.
const SHELVES = { pottery: 40, wine: 20, marble: 40 };
const PER_DAY = { pottery: 8, wine: 0.7, marble: 0 };
const USED_PER_DAY = { pottery: 5, wine: 0, marble: 0 };

const startingStock = () => ({ pottery: 30, wine: 0, marble: 0 });

const totalStock = (stock) => Object.keys(SHELVES).reduce((sum, good) => sum + (stock[good] ?? 0), 0);

// Room left for one good. Old saves may hold more jars than the shelf
// takes; they keep them, there is just no room for more.
function roomFor(stock, good) {
  return Math.max(0, Math.min(SHELVES[good] - stock[good], WAREHOUSE_CAPACITY - totalStock(stock)));
}

function warehouseFillLevel(stock, capacity = WAREHOUSE_CAPACITY) {
  if (!Number.isFinite(stock) || !Number.isFinite(capacity) || capacity <= 0) {
    throw new RangeError('stock/capacity must be finite, capacity > 0');
  }
  const rate = Math.min(1, Math.max(0, stock / capacity));
  if (rate < 1 / 3) return 1;
  if (rate <= 2 / 3) return 2;
  return 3;
}

function advanceWarehouseStock(stock, days, { perDay = PER_DAY, usedPerDay = USED_PER_DAY } = {}) {
  if (!Number.isFinite(days) || days < 0 || !Object.keys(SHELVES).every((good) => Number.isFinite(stock[good]))) {
    throw new RangeError('stock and days must be finite, days >= 0');
  }
  const next = { ...stock };
  for (const good of Object.keys(SHELVES)) {
    const change = (perDay[good] - usedPerDay[good]) * days;
    next[good] = Math.max(0, next[good] + Math.min(change, roomFor(next, good)));
  }
  return next;
}

export {
  WAREHOUSE_CAPACITY, SHELVES, startingStock, totalStock, roomFor, warehouseFillLevel, advanceWarehouseStock
};
