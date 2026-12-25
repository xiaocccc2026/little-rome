import { WAREHOUSE_CAPACITY } from './warehouse-stock.js';

const FOOD_TYPES = Object.freeze([
  'wheat',
  'vegetables',
  'fruit',
  'olives',
  'vines',
  'meat'
]);

const GOODS_TYPES = Object.freeze([
  'wine',
  'oil',
  'iron',
  'timber',
  'clay',
  'marble',
  'weapons',
  'furniture',
  'pottery'
]);

const GRANARY_CAPACITY = 2400;
// One warehouse size for the whole game: src/warehouse-stock.js (#42).
const WAREHOUSE_SLOTS = 4;
const WAREHOUSE_LOADS_PER_SLOT = WAREHOUSE_CAPACITY / WAREHOUSE_SLOTS;
const PILE_LEVELS = Object.freeze({
  EMPTY: 'empty',
  ONE_THIRD: 'one-third',
  HALF: 'half',
  FULL: 'full'
});

function assertAmount(amount, name = 'amount') {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new RangeError(`${name} must be a positive safe integer`);
  }
}

function resourceKind(resource) {
  if (FOOD_TYPES.includes(resource)) return 'food';
  if (GOODS_TYPES.includes(resource)) return 'goods';
  throw new TypeError(`Unknown supply resource: ${resource}`);
}

function validateStock(stock, kind) {
  if (stock === null || typeof stock !== 'object' || Array.isArray(stock)) {
    throw new TypeError('Initial stock must be an object');
  }

  const allowedTypes = kind === 'food' ? FOOD_TYPES : GOODS_TYPES;
  const inventory = {};
  for (const [resource, amount] of Object.entries(stock)) {
    if (!allowedTypes.includes(resource)) {
      throw new TypeError(`${resource} is not valid ${kind} stock`);
    }
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError(`${resource} stock must be a non-negative safe integer`);
    }
    if (amount > 0) inventory[resource] = amount;
  }
  return inventory;
}

function totalStock(inventory) {
  return Object.values(inventory).reduce((total, amount) => total + amount, 0);
}

function storageAccepts(storage, kind) {
  return (storage.type === 'granary' && kind === 'food')
    || ((storage.type === 'warehouse' || storage.type === 'ship') && kind === 'goods');
}

function createGranary(initialStock = {}) {
  const inventory = validateStock(initialStock, 'food');
  if (totalStock(inventory) > GRANARY_CAPACITY) {
    throw new RangeError('Granary capacity exceeded');
  }
  return { type: 'granary', capacity: GRANARY_CAPACITY, inventory };
}

function createWarehouse(initialStock = {}) {
  const inventory = validateStock(initialStock, 'goods');
  if (Object.keys(inventory).length > WAREHOUSE_SLOTS) {
    throw new RangeError('Warehouse has no free storage spaces');
  }
  if (Object.values(inventory).some((loads) => loads > WAREHOUSE_LOADS_PER_SLOT)) {
    throw new RangeError('Warehouse resource stack capacity exceeded');
  }
  if (totalStock(inventory) > WAREHOUSE_CAPACITY) {
    throw new RangeError('Warehouse capacity exceeded');
  }
  return {
    type: 'warehouse',
    capacity: WAREHOUSE_CAPACITY,
    slots: WAREHOUSE_SLOTS,
    loadsPerSlot: WAREHOUSE_LOADS_PER_SLOT,
    inventory
  };
}

function createDock() {
  return Object.freeze({ type: 'dock' });
}

function createShipManifest(initialCargo = {}) {
  const inventory = validateStock(initialCargo, 'goods');
  return { type: 'ship', inventory };
}

function addStock(storage, resource, amount) {
  assertAmount(amount);
  const kind = resourceKind(resource);
  if (!storage || typeof storage !== 'object' || !storage.inventory) {
    throw new TypeError('Storage must be a granary or warehouse');
  }

  const validForStorage = storage.type === 'granary'
    ? kind === 'food'
    : storage.type === 'warehouse' && kind === 'goods';
  if (!validForStorage) {
    throw new TypeError(`${resource} cannot be stored in a ${storage.type}`);
  }

  const inventory = { ...storage.inventory };
  inventory[resource] = (inventory[resource] || 0) + amount;

  if (storage.type === 'granary') {
    if (totalStock(inventory) > GRANARY_CAPACITY) {
      throw new RangeError('Granary capacity exceeded');
    }
  } else {
    if (inventory[resource] > WAREHOUSE_LOADS_PER_SLOT) {
      throw new RangeError('Warehouse resource stack capacity exceeded');
    }
    if (Object.keys(inventory).length > WAREHOUSE_SLOTS) {
      throw new RangeError('Warehouse has no free storage spaces');
    }
    if (totalStock(inventory) > WAREHOUSE_CAPACITY) {
      throw new RangeError('Warehouse capacity exceeded');
    }
  }
  return { ...storage, inventory };
}

function removeStock(storage, resource, amount) {
  assertAmount(amount);
  const kind = resourceKind(resource);
  if (!storage || typeof storage !== 'object' || !storage.inventory) {
    throw new TypeError('Storage must have an inventory');
  }
  if (!storageAccepts(storage, kind)) {
    throw new TypeError(`${resource} cannot be removed from a ${storage.type}`);
  }
  const current = storage.inventory[resource] || 0;
  if (amount > current) {
    throw new RangeError(`Insufficient ${resource} stock`);
  }
  const inventory = { ...storage.inventory };
  if (amount === current) {
    delete inventory[resource];
  } else {
    inventory[resource] = current - amount;
  }
  return { ...storage, inventory };
}

function getVisiblePileLevel(quantity, capacity) {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new RangeError('Pile quantity must be a non-negative finite number');
  }
  if (!Number.isFinite(capacity) || capacity <= 0) {
    throw new RangeError('Pile capacity must be a positive finite number');
  }
  if (quantity === 0) return PILE_LEVELS.EMPTY;
  if (quantity >= capacity) return PILE_LEVELS.FULL;
  if (quantity >= capacity / 2) return PILE_LEVELS.HALF;
  return PILE_LEVELS.ONE_THIRD;
}

function getStoragePileLevel(storage, resource) {
  const kind = resourceKind(resource);
  if (!storage || !storage.inventory) {
    throw new TypeError('Storage must have an inventory');
  }
  if (!storageAccepts(storage, kind)) {
    throw new TypeError(`${resource} cannot be stored in a ${storage.type}`);
  }
  const capacity = storage.type === 'granary'
    ? GRANARY_CAPACITY
    : storage.type === 'warehouse'
      ? WAREHOUSE_LOADS_PER_SLOT
      : null;
  if (capacity === null) {
    throw new TypeError('Visible pile levels require a granary or warehouse');
  }
  return getVisiblePileLevel(storage.inventory[resource] || 0, capacity);
}

function createCart(resource, amount) {
  assertAmount(amount);
  const kind = resourceKind(resource);
  return {
    cargo: {
      type: kind,
      resource,
      amount,
      unit: kind === 'food' ? 'units' : 'loads'
    }
  };
}

function transferAtDock(dock, from, to, resource, amount) {
  assertAmount(amount);
  if (!dock || dock.type !== 'dock') {
    throw new TypeError('A dock is required for a dock transfer');
  }
  if (resourceKind(resource) !== 'goods') {
    throw new TypeError('Dock transfers support goods only');
  }
  if (from?.type === 'warehouse' && to?.type === 'ship') {
    const updatedFrom = removeStock(from, resource, amount);
    const inventory = { ...to.inventory, [resource]: (to.inventory[resource] || 0) + amount };
    return {
      from: updatedFrom,
      to: { ...to, inventory },
      transferred: amount
    };
  }
  if (from?.type === 'ship' && to?.type === 'warehouse') {
    const updatedFrom = removeStock(from, resource, amount);
    const updatedTo = addStock(to, resource, amount);
    return {
      from: updatedFrom,
      to: updatedTo,
      transferred: amount
    };
  }
  throw new TypeError('Dock transfers require one warehouse and one ship manifest');
}

export {
  FOOD_TYPES,
  GOODS_TYPES,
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
};
