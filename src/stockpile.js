'use strict';

const PILE_LEVELS = Object.freeze([
  'empty',
  'low',
  'third',
  'half',
  'two-thirds',
  'full'
]);

function assertStock(stock) {
  if (stock === null || typeof stock !== 'object' || Array.isArray(stock)) {
    throw new TypeError('stock must be a non-array object');
  }

  let total = 0;
  const goods = [];
  for (const name of Reflect.ownKeys(stock)) {
    if (typeof name !== 'string' || name.length === 0) {
      throw new TypeError('stock keys must be non-empty strings');
    }
    const quantity = stock[name];
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
      throw new RangeError(`${name} quantity must be a non-negative finite number`);
    }
    total += quantity;
    if (!Number.isFinite(total)) {
      throw new RangeError('stock total must be finite');
    }
    goods.push({ name, quantity });
  }

  return { total, goods };
}

function assertOptions(options) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be an object');
  }

  const capacity = options.capacity === undefined ? 2400 : options.capacity;
  const slots = options.slots === undefined ? 8 : options.slots;
  if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity <= 0) {
    throw new RangeError('capacity must be a positive finite number');
  }
  if (!Number.isSafeInteger(slots) || slots <= 0) {
    throw new RangeError('slots must be a positive integer');
  }

  return { capacity, slots };
}

function levelFor(fillRate) {
  if (fillRate === 0) return 'empty';
  if (fillRate <= 0.2) return 'low';
  if (fillRate <= 0.4) return 'third';
  if (fillRate <= 0.6) return 'half';
  if (fillRate <= 0.85) return 'two-thirds';
  return 'full';
}

function allocateVisibleSlots(goods, filledSlots, slots) {
  const allocations = goods.map((good, index) => {
    const exact = good.share * filledSlots;
    const count = Math.floor(exact);
    return { index, count, remainder: exact - count };
  });
  let remaining = filledSlots - allocations.reduce((sum, item) => sum + item.count, 0);

  const byRemainder = [...allocations].sort((a, b) => (
    b.remainder - a.remainder || a.index - b.index
  ));
  for (let index = 0; index < remaining; index += 1) {
    allocations[byRemainder[index].index].count += 1;
  }

  const visibleSlots = [];
  for (let index = 0; index < goods.length; index += 1) {
    for (let count = 0; count < allocations[index].count; count += 1) {
      visibleSlots.push(goods[index].name);
    }
  }
  while (visibleSlots.length < slots) visibleSlots.push(null);
  return visibleSlots;
}

function analyzeStockpile(stock, options = {}) {
  const { total, goods: unsortedGoods } = assertStock(stock);
  const { capacity, slots } = assertOptions(options);
  const fillRate = total / capacity;
  const displayFillRate = Math.min(1, Math.max(0, fillRate));
  const filledSlots = Math.round(displayFillRate * slots);
  const goods = unsortedGoods
    .sort((a, b) => b.quantity - a.quantity || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(({ name, quantity }) => ({
      name,
      quantity,
      share: total === 0 ? 0 : quantity / total
    }));

  return {
    total,
    capacity,
    fillRate,
    displayFillRate,
    overflow: Math.max(0, total - capacity),
    level: levelFor(fillRate),
    goods,
    visibleSlots: allocateVisibleSlots(goods, filledSlots, slots),
    summary: {
      goodsKinds: goods.length,
      filledSlots,
      emptySlots: slots - filledSlots
    }
  };
}

module.exports = { PILE_LEVELS, analyzeStockpile };
