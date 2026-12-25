// What the festivals hang along the streets, what grows in each season, and
// the children and the crier (#102): only for the eye. Pure rules, so the same
// city always gives the same places; nothing of this is saved. The drawing is
// in src/festive-view.js.
import { FESTIVAL_SITES, GUARDS, QUAY } from './city-art.js';
import { apart, away, chance, openGround, pick, streetsOf, yards, yardsFor } from './critters.js';
import { SEASONS } from './season.js';

export const MOST = Object.freeze({ garlands: 10, lamps: 6, plants: 40, children: 3, criers: 1 });
export const KINDS = 3; // pictures of plants for each season
const KEPT = new Set([...GUARDS, ...FESTIVAL_SITES, ...Object.values(QUAY)].map(String));
const keyOf = (x, y) => `${x},${y}`;

export const plantFrame = (season, [x, y]) => SEASONS.indexOf(season) * KINDS + Math.floor(chance(y, x) * KINDS);

// Grass that something grows on, thickest around the town.
export function plantsFor(city, trees) {
  const open = openGround(city, trees);
  const played = new Set((playgroundFor(city, trees)?.tiles ?? []).map(String));
  const tiles = [];
  for (let x = -14; x <= 28; x += 1) {
    for (let y = -12; y <= 28; y += 1) {
      if (open(x, y) && !KEPT.has(keyOf(x, y)) && !played.has(keyOf(x, y))) tiles.push([x, y]);
    }
  }
  return pick(tiles, MOST.plants, 2, ([x, y]) => away(x, y) / 2 + 7 * chance(x, y));
}

// Along the back edges of the streets, where no roof hides them. `side` is
// 'right' for the edge towards y - 1 and 'left' for the one towards x - 1.
// A small festival gets half as much, and no festival nothing.
export function festiveStreets(city, trees, festival) {
  if (!festival) return { garlands: [], lamps: [] };
  const open = openGround(city, trees);
  const roads = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
  const arches = new Set(city.aqueducts.map(({ x, y }) => keyOf(x, y)));
  const low = (x, y) => !arches.has(keyOf(x, y)) && (open(x, y) || roads.has(keyOf(x, y)));
  const edges = [];
  for (const key of streetsOf(city)) {
    const [x, y] = key.split(',').map(Number);
    if (arches.has(key)) continue;
    const shaded = low(x + 1, y + 1) ? 0 : 3;
    if (!roads.has(keyOf(x, y - 1)) && low(x + 1, y)) edges.push({ tile: [x, y], side: 'right', shaded });
    if (!roads.has(keyOf(x - 1, y)) && low(x, y + 1)) edges.push({ tile: [x, y], side: 'left', shaded });
  }
  const share = festival.size === 'big' ? 1 : 0.5;
  const choose = (list, most, far) => {
    const found = [];
    const worth = ({ tile: [x, y], shaded }) => away(x, y) + 2 * chance(x, y) + shaded;
    for (const edge of [...list].sort((a, b) => worth(a) - worth(b))) {
      if (found.length < most && found.every(({ tile }) => apart(tile, edge.tile) >= far)) found.push(edge);
    }
    return found;
  };
  const garlands = choose(edges, MOST.garlands * share, 2);
  const used = new Set(garlands.map(({ tile }) => String(tile)));
  const lamps = choose(edges.filter(({ tile, shaded }) => !shaded && !used.has(String(tile))), MOST.lamps * share, 3);
  const plain = ({ tile, side }) => ({ tile, side });
  return { garlands: garlands.map(plain), lamps: lamps.map(plain) };
}

// Where the children run round: four open tiles together if there are any near
// a house, else one; never where the cats or the pigeons are. `middle` is the
// centre of it on the map and `tiles` the ground it takes.
export function playgroundFor(city, trees) {
  const homes = city.residences.filter(({ residents }) => residents > 0);
  if (!homes.length) return null;
  const { at, has } = yards(city, trees);
  const { cats, pigeons } = yardsFor(city, trees);
  const theirs = new Set([...cats.flat(), ...pigeons].map(String));
  const free = (x, y) => has(x, y) && !KEPT.has(keyOf(x, y)) && !theirs.has(keyOf(x, y));
  const square = ([x, y]) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  const near = (far) => at.filter(([x, y]) => free(x, y) && homes.some((home) => apart([home.x, home.y], [x, y]) <= far));
  const wide = near(5).filter((tile) => square(tile).every(([x, y]) => free(x, y)));
  const [tile] = pick(wide.length ? wide : near(3), 1, 0, ([x, y]) => away(x, y) + 2 * chance(y, x));
  if (!tile) return null;
  return wide.length ? { tiles: square(tile), middle: [tile[0] + 0.5, tile[1] + 0.5] } : { tiles: [tile], middle: tile };
}

// Beside the front of the first open market, or null.
export function crierFor(city, trees) {
  if (!city.residences.some(({ residents }) => residents > 0)) return null;
  const open = openGround(city, trees);
  const roads = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
  const low = (x, y) => open(x, y) || roads.has(keyOf(x, y));
  for (const { kind, x, y, complete, fire } of city.buildings) {
    if (kind !== 'market' || !complete || fire) continue;
    const spots = [[x, y + 1, 'right'], [x + 1, y, 'left'], [x - 1, y + 1, 'right'], [x + 1, y - 1, 'left']]
      .filter(([a, b]) => !KEPT.has(keyOf(a, b)) && !city.aqueducts.some((piece) => piece.x === a && piece.y === b));
    const spot = spots.find(([a, b]) => low(a, b) && low(a + 1, b + 1)) ?? spots.find(([a, b]) => low(a, b));
    if (spot) return { tile: spot.slice(0, 2), side: spot[2] };
  }
  return null;
}
