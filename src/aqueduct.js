// The aqueduct (#73): water from the spring north of the city. Pure rules.
// It stands on `city.aqueducts`, a list of its own, because it may share a
// tile with a street or with a straight piece of wall. Water runs from the
// spring through every piece that touches the last; `refreshWater` writes
// `wet` on what it reaches: the pieces, and fountains and bathhouses beside
// one. Call it whenever something was built or taken down.
import { GROWTH, newWalls } from './districts.js';
import { hasWall } from './scenarios.js';

export const SPRING = [6, -15]; // where it rises, unless an old city built there
export const DRINKS = ['fountain', 'bathhouse'];
const REACH = 40; // new tiles in one order
const STEP = 100;
const BEND = 1;
const ON_STREET = 30; // cross a street, but do not follow it
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const keyOf = (x, y) => `${x},${y}`;
const around = ([x, y]) => SIDES.map(([dx, dy]) => [x + dx, y + dy]);
const piecesOf = (city) => new Map((city.aqueducts ?? []).map((piece) => [keyOf(piece.x, piece.y), piece]));

// Keys of every tile with running water, the spring included.
export function wetTiles(city) {
  if (!city.spring) return new Set();
  const pieces = piecesOf(city);
  const wet = new Set([String(city.spring)]);
  const queue = [city.spring];
  while (queue.length) {
    for (const [x, y] of around(queue.pop())) {
      const key = keyOf(x, y);
      if (wet.has(key) || !pieces.has(key)) continue;
      wet.add(key);
      queue.push([x, y]);
    }
  }
  return wet;
}

// Is there running water right beside these tiles?
export const isBesideWater = (city, tiles, wet = wetTiles(city)) =>
  tiles.some((tile) => around(tile).some((next) => wet.has(String(next))));

// `tilesOf(building)` gives the ground of a building. Returns true when
// anything changed.
export function refreshWater(city, tilesOf) {
  const wet = wetTiles(city);
  let changed = false;
  const mark = (item, now) => {
    if (Boolean(item.wet) === now) return;
    changed = true;
    if (now) item.wet = true;
    else delete item.wet;
  };
  for (const piece of city.aqueducts) mark(piece, wet.has(keyOf(piece.x, piece.y)));
  for (const building of city.buildings) {
    if (DRINKS.includes(building.kind)) mark(building, isBesideWater(city, tilesOf(building), wet));
  }
  return changed;
}

// The walls that stand, and those a later district will bring: the
// aqueduct only goes straight through a plain piece of either.
function wallsAt(city) {
  const later = [...(hasWall(city) ? [] : ['city-wall']), ...GROWTH.filter((kind) => !(city.built[kind] > 0))];
  return new Map([...later.flatMap((kind) => newWalls(kind, city)), ...city.walls].map(({ kind, x, y }) => [keyOf(x, y), kind]));
}
const goesThrough = (wall, [dx]) => (dx === 0 ? wall === 'wall-x' : wall === 'wall-y');

// Every way the water could be led on from what is there: a map from tile
// to the new tiles it takes, nearest the water first. `free(x, y)` is
// ground the aqueduct may stand on, `roads` a set of street tiles.
export function waterWays(city, { free, roads }) {
  const pieces = piecesOf(city);
  const walls = wallsAt(city);
  const best = new Map();
  const queue = []; // by cost
  const push = (at) => {
    const key = `${at.x},${at.y}:${at.side ?? ''}`;
    if ((best.get(key)?.cost ?? Infinity) <= at.cost) return;
    best.set(key, at);
    (queue[at.cost] ??= []).push(at);
  };
  const sources = [...wetTiles(city)].map((key) => key.split(',').map(Number))
    .concat(city.projects.filter(({ kind }) => kind === 'aqueduct').flatMap(({ tiles }) => tiles));
  for (const [x, y] of sources) push({ x, y, side: null, from: null, cost: 0, fresh: 0 });
  const ways = new Map();
  for (let cost = 0; cost < queue.length; cost += 1) {
    for (const at of queue[cost] ?? []) {
      if (best.get(`${at.x},${at.y}:${at.side ?? ''}`) !== at) continue;
      const here = keyOf(at.x, at.y);
      const onWall = walls.has(here);
      if (at.fresh > 0 && !onWall && !ways.has(here)) ways.set(here, at);
      for (const side of SIDES) {
        if (at.side && side[0] === -at.side[0] && side[1] === -at.side[1]) continue;
        if (onWall && (at.side ? side !== at.side : !goesThrough(walls.get(here), side))) continue;
        const [x, y] = [at.x + side[0], at.y + side[1]];
        const key = keyOf(x, y);
        if (walls.has(key) && !goesThrough(walls.get(key), side)) continue;
        const old = pieces.has(key); // cut off from the water: use it again
        if (!old && (at.fresh >= REACH || !free(x, y))) continue;
        push({
          x, y, side, from: at, fresh: at.fresh + (old ? 0 : 1),
          cost: at.cost + (old ? 1 : STEP + (roads.has(key) ? ON_STREET : 0)) + (at.side && at.side !== side ? BEND : 0)
        });
      }
    }
  }
  return new Map([...ways].map(([key, end]) => {
    const tiles = [];
    for (let at = end; at.from; at = at.from) if (!pieces.has(keyOf(at.x, at.y))) tiles.unshift([at.x, at.y]);
    return [key, tiles];
  }));
}

// Which picture a piece shows: `at` are the tiles it may join, as keys.
function shapeOf(x, y, at) {
  const [e, w, s, n] = SIDES.map(([dx, dy]) => at.has(keyOf(x + dx, y + dy)));
  if ((e && w) || (!n && !s)) return e ? 'x' : 'x-end';
  if ((n && s) || (!e && !w)) return s ? 'y' : 'y-end';
  return `corner-${e ? 'e' : 'w'}${n ? 'n' : 's'}`;
}
export function aqueductArt(city, { x, y, wet }) {
  const wall = city.walls.find((item) => item.x === x && item.y === y);
  const joins = new Set([...piecesOf(city).keys(), String(city.spring)]);
  const shape = wall && !wall.kind.startsWith('wall-gate') ? `${wall.kind === 'wall-x' ? 'y' : 'x'}-wall` : shapeOf(x, y, joins);
  return `aqueduct-${shape}${wet ? '' : '-dry'}`;
}
// One tile of the building site, 1 to 3 as it rises.
export function aqueductSite(city, tiles, [x, y], progress) {
  const joins = new Set([...piecesOf(city).keys(), ...tiles.map(String), String(city.spring)]);
  const axis = joins.has(keyOf(x + 1, y)) || joins.has(keyOf(x - 1, y)) ? 'x' : 'y';
  return `aqueduct-${axis}-site-${progress < 34 ? 1 : progress < 67 ? 2 : 3}`;
}
