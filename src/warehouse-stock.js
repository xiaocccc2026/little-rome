// What lies in the warehouse, good by good (#42). Carts from the workshops
// bring pottery, oil and wine and the houses use some (src/workshops.js);
// marble only comes by ship (src/harbour.js). Pure functions.
const WAREHOUSE_CAPACITY = 100;
// Each good has its own shelf, so jars never crowd out the marble.
const SHELVES = { pottery: 30, oil: 15, wine: 15, marble: 40 };

const startingStock = () => ({ pottery: 30, oil: 0, wine: 0, marble: 0 });

const totalStock = (stock) => Object.keys(SHELVES).reduce((sum, good) => sum + (stock[good] ?? 0), 0);

// Room left for one good. Old saves may hold more jars than the shelf
// takes; they keep them, there is just no room for more.
// `size` is 2 for the river port's double warehouse (#58).
function roomFor(stock, good, size = 1) {
  return Math.max(0, Math.min(SHELVES[good] * size - stock[good], WAREHOUSE_CAPACITY * size - totalStock(stock)));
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

export {
  WAREHOUSE_CAPACITY, SHELVES, startingStock, totalStock, roomFor, warehouseFillLevel
};
