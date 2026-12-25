// Flower beds, cypresses, benches and paving the player puts down (#111).
// Only for the eye: no house, rating, job or advisor looks at them. They are
// a list of their own, city.decor, and takenTiles() in orders.js does not
// know them, so everything else still counts their ground as free. Pure
// rules (no Phaser, no DOM). City coordinates.
import { TREES } from './city-art.js';
import { isInsideWalls, takenTiles } from './orders.js';
import { riverKind } from './pixel-art.js';

export const DECOR_LIMIT = 120;
// What one costs, and what comes back in full when it goes.
export const DECOR_COSTS = Object.freeze({ flowers: 3, cypress: 3, 'bench-x': 2, 'bench-y': 2, paving: 1 });
export const DECOR_KINDS = Object.keys(DECOR_COSTS);

const at = (x, y) => (item) => item.x === x && item.y === y;
export const decorOn = (city, x, y) => city.decor.find(at(x, y)) ?? null;

// Can this go here? null, or why not: 'inside', 'taken', 'tree', 'limit' or
// 'noMoney'.
export function decorProblem(city, kind, x, y) {
  if (!Object.hasOwn(DECOR_COSTS, kind)) throw new RangeError(`Unknown decoration: ${kind}`);
  if (!isInsideWalls(city, x, y)) return 'inside';
  if (decorOn(city, x, y) || takenTiles(city).has(`${x},${y}`) || riverKind(x + 4, y) !== 'grass') return 'taken';
  if (TREES.some(at(x, y))) return 'tree';
  if (city.decor.length >= DECOR_LIMIT) return 'limit';
  return city.denarii < DECOR_COSTS[kind] ? 'noMoney' : null;
}

// Returns { item, cost } or { reason }.
export function placeDecor(city, kind, x, y) {
  const reason = decorProblem(city, kind, x, y);
  if (reason) return { reason };
  const item = { kind, x, y };
  city.decor.push(item);
  city.denarii -= DECOR_COSTS[kind];
  return { item, cost: DECOR_COSTS[kind] };
}

// Take away everything `gone` says, for all its money: { items, refund }.
function takeAway(city, gone) {
  const items = city.decor.filter(gone);
  if (!items.length) return { items, refund: 0 };
  const refund = items.reduce((sum, { kind }) => sum + DECOR_COSTS[kind], 0);
  city.decor = city.decor.filter((item) => !items.includes(item));
  city.denarii += refund;
  return { items, refund };
}
export const takeBackDecor = (city, x, y) => takeAway(city, at(x, y));

// Something gets built on these tiles (src/orders.js).
export function decorGivesWay(city, tiles) {
  if (!city.decor?.length) return { items: [], refund: 0 };
  const wanted = new Set(tiles.map(([x, y]) => `${x},${y}`));
  return takeAway(city, ({ x, y }) => wanted.has(`${x},${y}`));
}

// For src/city-save.js: known kinds on whole tiles, one to a tile.
export const isDecor = (list) => Array.isArray(list) && list.length <= DECOR_LIMIT
  && list.every((item) => item && Object.hasOwn(DECOR_COSTS, item.kind) && Number.isInteger(item.x) && Number.isInteger(item.y))
  && new Set(list.map(({ x, y }) => `${x},${y}`)).size === list.length;
