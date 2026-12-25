// A fishing boat, ducks, sun on the water and men who carry the goods of a
// ship (#101): only for the eye. Pure rules, nothing of this is saved. The
// drawing is in src/river-life-view.js.
import { riverKind } from './pixel-art.js';
import { tilesOfBuilding } from './services.js';

export const RIVER_MOST = Object.freeze({ boats: 1, ducks: 3, glints: 12, porters: 2 });
const SHORT = 5; // tiles; there is no point in rowing less
const LANE = 15; // the row of the fishing boat: always water, two rows from the ships
const [WEST, EAST] = [-14, 24]; // the stretch players look at
const HEART = 8;

const keyOf = (x, y) => `${x},${y}`;

// Water with nothing over it or in it: no dock, bridge or aqueduct.
export function openWater(city) {
  const taken = new Set([
    ...[...city.roads, ...city.aqueducts].map(({ x, y }) => keyOf(x, y)),
    ...[...city.projects.flatMap(({ tiles }) => tiles), ...city.buildings.flatMap(tilesOfBuilding)].map(([x, y]) => keyOf(x, y))
  ]);
  return (x, y) => riverKind(x + 4, y).startsWith('water') && !taken.has(keyOf(x, y));
}

// Stretches of a row where `fits(x)` holds, as [first, last].
function runs(fits) {
  const found = [];
  for (let x = WEST; x <= EAST; x += 1) {
    if (!fits(x)) continue;
    const last = found.at(-1);
    if (last?.[1] === x - 1) last[1] = x;
    else found.push([x, x]);
  }
  return found.filter(([from, to]) => to - from + 1 >= SHORT);
}
const nearest = (stretches) => stretches
  .sort((a, b) => Math.abs((a[0] + a[1]) / 2 - HEART) - Math.abs((b[0] + b[1]) / 2 - HEART))[0] ?? null;

// Where the boat rows to and fro, { from: [x, y], to: [x, y] }, or null. The
// rows beside it are free too, since the boat is wider than its tile.
export function laneFor(city) {
  const open = openWater(city);
  const wide = (x) => [0, 1].every((more) => open(x, LANE + more)) && !riverKind(x + 4, LANE - 1).startsWith('grass');
  const run = nearest(runs(wide));
  if (!run) return null;
  const [from, to] = run[1] - run[0] > 9 ? [run[1] - 9, run[1]] : run;
  return { from: [from + 1, LANE], to: [to - 1, LANE] };
}

// The ducks keep to the water along the far bank, on a stretch without a step.
export function pondFor(city) {
  const open = openWater(city);
  const middle = ([from, to]) => Math.abs((from + to) / 2 - HEART);
  const best = [17, 18, 19].map((y) => ({ y, run: nearest(runs((x) => riverKind(x + 4, y) === 'water-south' && open(x, y))) }))
    .filter(({ run }) => run).sort((a, b) => middle(a.run) - middle(b.run))[0];
  if (!best) return null;
  const { y, run } = best;
  const west = Math.max(run[0], Math.min(run[1] - 7, HEART - 8)); // in sight of the dock
  return { from: [west, y], to: [Math.min(run[1], west + 7), y] };
}

// Tiles the sun can glitter on.
export function glitterFor(city) {
  const open = openWater(city);
  const tiles = [];
  for (let x = WEST; x <= EAST; x += 1) {
    for (let y = 14; y <= 18; y += 1) if (riverKind(x + 4, y) === 'water' && open(x, y)) tiles.push([x, y]);
  }
  return tiles;
}

// How many glints: few at night, none under clouds.
export const glintsFor = ({ night, wet }) => (wet ? 0 : night ? RIVER_MOST.glints / 4 : RIVER_MOST.glints);
