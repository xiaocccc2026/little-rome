// Cats, a dog or two, pigeons, sheep and smoke from the hearths (#95): only
// for the eye. Pure rules, so the same city always gives the same places;
// nothing of this is saved and nobody walks around it. The drawing is in
// src/critters-view.js.
import { FESTIVAL_SITES, houseArt } from './city-art.js';
import { areasOf } from './districts.js';
import { isInsideWalls, reachableRoads } from './orders.js';
import { riverKind } from './pixel-art.js';
import { tilesOfBuilding } from './services.js';

export const MOST = Object.freeze({ cats: 3, dogs: 2, pigeons: 6, sheep: 4, hearths: 6 });
// Where the smoke comes out, in pixels from the left and top of the picture:
// the chimney where there is one, else the top of the roof, as from thatch.
export const CHIMNEYS = Object.freeze({
  'house-1': [24, 3], 'house-2': [16, 3], 'house-2b': [34, 3], 'house-3': [16, 3], 'house-3b': [32, 3], 'house-3c': [12, 3],
  'house-4': [36, 1], 'house-4b': [27, 0], 'house-4c': [24, 3], 'house-5': [24, 3], 'house-6': [24, 3],
  villa: [30, 6], 'villa-b': [62, 6] // (#175)
});
// Pigeons like the open ground by these.
const SQUARES = new Set(['market', 'temple', 'small-temple', 'library', 'theater', 'arena', 'statue']);

const keyOf = (x, y) => `${x},${y}`;
const around = (x, y) => [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]];
export const apart = ([a, b], [x, y]) => Math.abs(a - x) + Math.abs(b - y);
const block = (x, y) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [x + i, y + j]));
const HEART = [7, 5]; // the middle of the first town, where players look
export const away = (x, y) => Math.hypot(x - HEART[0], y - HEART[1]);
// The same number for the same tile, always; 0 up to 1.
export function chance(x, y) {
  let hash = Math.imul(x + 211, 0x45d9f3b) ^ Math.imul(y + 83, 0x119de1f3);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
export const pick = (tiles, most, far, worth) => {
  const found = [];
  for (const { tile } of tiles.map((tile) => ({ tile, at: worth(tile) })).sort((a, b) => a.at - b.at)) {
    if (found.length >= most) break;
    if (found.every((other) => apart(other, tile) >= far)) found.push(tile);
  }
  return found;
};

// Grass that nothing stands on. `trees` are the ones still standing.
export function openGround(city, trees) {
  const taken = new Set([
    ...city.roads, ...city.residences, ...city.walls, ...city.aqueducts, ...city.decor, ...trees
  ].map(({ x, y }) => keyOf(x, y)));
  for (const [x, y] of [
    ...city.projects.flatMap(({ tiles }) => tiles), ...city.buildings.flatMap(tilesOfBuilding), ...FESTIVAL_SITES, city.spring
  ]) taken.add(keyOf(x, y));
  return (x, y) => riverKind(x + 4, y) === 'grass' && !taken.has(keyOf(x, y));
}
// Of that, the tiles inside the walls that no roof hides: `at` is each one,
// `has(x, y)` asks.
export function yards(city, trees) {
  const open = openGround(city, trees);
  const roads = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
  for (const { x, y } of city.aqueducts) roads.delete(keyOf(x, y)); // arches overhead
  const low = (x, y) => open(x, y) || roads.has(keyOf(x, y));
  const at = [];
  for (const { west, east, north, south } of areasOf(city)) {
    for (let x = west; x <= east; x += 1) {
      for (let y = north; y <= south; y += 1) {
        if (open(x, y) && low(x + 1, y) && low(x, y + 1) && low(x + 1, y + 1)) at.push([x, y]);
      }
    }
  }
  const all = new Set(at.map(String));
  return { at, has: (x, y) => all.has(keyOf(x, y)) };
}

// { cats: [[tile, tile]], pigeons: [tile] }: a cat goes to and fro between its
// two tiles, by a house if it can; the pigeons fly from one of theirs to the
// next, by a square if they can.
export function yardsFor(city, trees) {
  const { at, has } = yards(city, trees);
  const by = (places, far) => ([x, y]) => (places.some((place) => apart(place, [x, y]) <= far) ? 0 : 3);
  const byHome = by(city.residences.map(({ x, y }) => [x, y]), 1);
  const bySquare = by(city.buildings.filter(({ kind }) => SQUARES.has(kind)).map(({ x, y }) => [x, y]), 4);
  const cats = pick(at, MOST.cats, 4, ([x, y]) => away(x, y) / 2 + 4 * chance(x, y) + byHome([x, y]))
    .map((tile) => [tile, around(...tile).find(([x, y]) => has(x, y)) ?? tile]);
  const theirs = new Set(cats.flat().map(String));
  const pigeons = pick(at.filter((tile) => !theirs.has(String(tile))), 3, 3, ([x, y]) => away(x, y) / 2 + 4 * chance(y, x) + bySquare([x, y]));
  return { cats, pigeons };
}
// Houses with somebody at the fire.
export const hearthsOf = ({ residences }) => residences
  .filter((home) => home.residents > 0 && !home.fire && CHIMNEYS[houseArt(home)])
  .sort((a, b) => chance(a.x, a.y) - chance(b.x, b.y)).slice(0, MOST.hearths);
// The middle of the nine tiles the sheep keep to, or null: the meadow nearest
// to the town, but never up against a wall.
export function pastureFor(city, trees) {
  const open = openGround(city, trees);
  const areas = (x, y) => isInsideWalls(city, x, y);
  const meadows = [];
  for (let x = -14; x <= 28; x += 1) {
    for (let y = -12; y <= 28; y += 1) {
      if (block(x, y).every(([a, b]) => open(a, b) && !areas(a, b))) meadows.push([x, y]);
    }
  }
  return pick(meadows, 1, 0, ([x, y]) => away(x, y) + 3 * chance(x, y))[0] ?? null;
}

// A dog keeps to the streets in the middle of town. `roll` is 0 up to 1. It only
// turns back at a dead end.
export function nextStep(roads, at, from, roll) {
  const ways = around(...at).filter(([x, y]) => roads.has(keyOf(x, y)));
  const onward = ways.filter((tile) => String(tile) !== String(from));
  return (onward.length ? onward : ways)[Math.floor(roll * (onward.length || ways.length))] ?? null;
}
export const streetsOf = (city) => new Set([...reachableRoads(city)].filter((key) => {
  const [x, y] = key.split(',').map(Number);
  return away(x, y) <= 9 && isInsideWalls(city, x, y);
}));
