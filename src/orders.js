// The player's orders (#5): the city picks the spot, the player says yes
// or asks for another, builders walk over and the thing gets built.
// Pure rules on the city state (no Phaser, no DOM). City coordinates.
import { FESTIVAL_SITES, GUARDS, artFor, footprint } from './city-art.js';
import { riverKind } from './pixel-art.js';

// Prices from docs/data-standards.md and #5: road per tile, housing plot, farm.
export const ORDER_COSTS = { road: 4, housing: 10, farm: 40 };
export const FARM_KIND = 'wheat-farm';
const FARM_JOBS = 10;
const ROAD_RUN = 3; // tiles per road order
// Work needed, in the same unit the market site uses (100 = the market).
const WORK = { road: 5, housing: 25, farm: 60 };
export const BUILDER_RATE = 0.4; // work per builder per game second

// Newcomers and carts arrive here; a road counts only if it leads here.
export const CITY_ENTRY = [19, 9];
const CENTRE = [5.5, 6];
const BOUNDS = { west: -10, east: 27, north: -9, south: 24 };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const keyOf = (x, y) => `${x},${y}`;
const around = (x, y) => SIDES.map(([dx, dy]) => [x + dx, y + dy]);
const isGrass = (x, y) => riverKind(x + 4, y) === 'grass';
const inBounds = (x, y) => x >= BOUNDS.west && x <= BOUNDS.east && y >= BOUNDS.north && y <= BOUNDS.south;
const fromCentre = (x, y) => Math.hypot(x - CENTRE[0], y - CENTRE[1]);

export function roadKeysOf(city) {
  return new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
}

// Every tile something already stands on, or is about to. Trees are not
// here: the builders clear them.
export function takenTiles(city) {
  const taken = roadKeysOf(city);
  const add = ([x, y]) => taken.add(keyOf(x, y));
  city.residences.forEach(({ x, y }) => add([x, y]));
  city.walls.forEach(({ x, y }) => add([x, y]));
  city.buildings.forEach((building) => footprint(artFor(building), building.x, building.y).forEach(add));
  city.projects.forEach(({ tiles }) => tiles.forEach(add));
  GUARDS.forEach(add);
  FESTIVAL_SITES.forEach(add);
  return taken;
}

// Roads you can walk to from the city entry.
export function reachableRoads(city) {
  const roads = roadKeysOf(city);
  const reached = new Set();
  const queue = [CITY_ENTRY];
  while (queue.length) {
    const [x, y] = queue.pop();
    const key = keyOf(x, y);
    if (!roads.has(key) || reached.has(key)) continue;
    reached.add(key);
    queue.push(...around(x, y));
  }
  return reached;
}

function wallBox(city) {
  const xs = city.walls.map(({ x }) => x);
  const ys = city.walls.map(({ y }) => y);
  return { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...ys), south: Math.max(...ys) };
}
const inside = (box, x, y) => x > box.west && x < box.east && y > box.north && y < box.south;
const touches = (box, x, y) => x >= box.west && x <= box.east && y >= box.north && y <= box.south;

const roadBeside = (tiles, roads) => {
  for (const [x, y] of tiles) {
    const road = around(x, y).find(([a, b]) => roads.has(keyOf(a, b)));
    if (road) return road;
  }
  return null;
};

// The tile straight ahead of each dead end, kept free so it can grow.
function roadHeads(city) {
  const roads = roadKeysOf(city);
  const heads = new Set();
  for (const { x, y } of city.roads) {
    const links = around(x, y).filter(([a, b]) => roads.has(keyOf(a, b)));
    if (links.length === 1) heads.add(keyOf(2 * x - links[0][0], 2 * y - links[0][1]));
  }
  return heads;
}

function housingPlans(city) {
  const taken = takenTiles(city);
  const roads = reachableRoads(city);
  const heads = roadHeads(city);
  const box = wallBox(city);
  const plans = [];
  for (let x = box.west + 1; x < box.east; x += 1) {
    for (let y = box.north + 1; y < box.south; y += 1) {
      if (taken.has(keyOf(x, y)) || !isGrass(x, y)) continue;
      const access = roadBeside([[x, y]], roads);
      if (!access) continue;
      const rank = fromCentre(x, y) + (heads.has(keyOf(x, y)) ? 100 : 0);
      plans.push({ kind: 'housing', x, y, tiles: [[x, y]], access, rank });
    }
  }
  return plans;
}

// Farms stay outside the walls, like the first two.
function farmPlans(city) {
  const taken = takenTiles(city);
  const roads = reachableRoads(city);
  const box = wallBox(city);
  const plans = [];
  for (let x = BOUNDS.west + 3; x <= BOUNDS.east; x += 1) {
    for (let y = BOUNDS.north + 3; y <= BOUNDS.south; y += 1) {
      const tiles = footprint(artFor({ kind: FARM_KIND }), x, y);
      if (tiles.some(([a, b]) => taken.has(keyOf(a, b)) || !isGrass(a, b) || touches(box, a, b))) continue;
      const access = roadBeside(tiles, roads);
      if (access) plans.push({ kind: 'farm', x, y, tiles, access, rank: fromCentre(x - 1.5, y - 1.5) });
    }
  }
  return plans;
}

// Roads grow straight on from a dead end first; when those are used up
// they branch off the side. A run never lies against another road, so
// blocks of houses fit between streets.
function roadPlans(city, maxTiles) {
  const taken = takenTiles(city);
  const allRoads = roadKeysOf(city);
  const roads = reachableRoads(city);
  const box = wallBox(city);
  const plans = [];
  for (const { x, y } of city.roads) {
    if (!roads.has(keyOf(x, y))) continue;
    const links = around(x, y).filter(([a, b]) => allRoads.has(keyOf(a, b)));
    for (const [dx, dy] of SIDES) {
      const tiles = [];
      for (let step = 1; step <= Math.min(ROAD_RUN, maxTiles); step += 1) {
        const tile = [x + dx * step, y + dy * step];
        const previous = keyOf(tile[0] - dx, tile[1] - dy);
        if (!inBounds(...tile) || taken.has(keyOf(...tile)) || !isGrass(...tile)) break;
        if (around(...tile).some(([a, b]) => keyOf(a, b) !== previous && allRoads.has(keyOf(a, b)))) break;
        tiles.push(tile);
      }
      if (!tiles.length) continue;
      const own = new Set(tiles.map((tile) => keyOf(...tile)));
      const plots = new Set(tiles.flatMap((tile) => around(...tile))
        .filter(([a, b]) => inside(box, a, b) && isGrass(a, b)
          && !taken.has(keyOf(a, b)) && !own.has(keyOf(a, b)) && !roadBeside([[a, b]], roads))
        .map(([a, b]) => keyOf(a, b)));
      const straight = links.length === 1 && links[0][0] === x - dx && links[0][1] === y - dy;
      const [endX, endY] = tiles[tiles.length - 1];
      plans.push({
        kind: 'road', x: endX, y: endY, tiles, access: [x, y],
        rank: (straight ? 0 : 100) - plots.size * 10 - tiles.length + fromCentre(endX, endY) / 10
      });
    }
  }
  return plans;
}

export function costOf(kind, tileCount = 1) {
  return kind === 'road' ? ORDER_COSTS.road * tileCount : ORDER_COSTS[kind];
}

// The spot the city suggests. `turn` counts how often the player asked
// for another one. Returns { plan, choices } or { reason }.
export function planOrder(city, kind, turn = 0) {
  if (!Object.hasOwn(ORDER_COSTS, kind)) throw new RangeError(`Unknown order: ${kind}`);
  if (city.denarii < ORDER_COSTS[kind]) return { reason: 'noMoney', cost: ORDER_COSTS[kind] };
  const plans = kind === 'housing' ? housingPlans(city)
    : kind === 'farm' ? farmPlans(city)
      : roadPlans(city, Math.floor(city.denarii / ORDER_COSTS.road));
  if (!plans.length) return { reason: 'noSpot' };
  plans.sort((a, b) => a.rank - b.rank || a.x - b.x || a.y - b.y);
  // Farm spots overlap a lot; "another spot" should visibly move.
  const choices = kind === 'farm' ? plans.filter((plan, index) => !plans.slice(0, index)
    .some((other) => other.x === plan.x && Math.abs(other.y - plan.y) === 1)) : plans;
  const { rank, ...plan } = choices[turn % choices.length];
  return { plan: { ...plan, cost: costOf(kind, plan.tiles.length) }, choices: choices.length };
}

// Pay and open the building site. The city may have changed since the
// preview, so money and ground are checked again.
export function placeOrder(city, plan) {
  const cost = costOf(plan.kind, plan.tiles.length);
  if (city.denarii < cost) return { reason: 'noMoney', cost };
  const taken = takenTiles(city);
  if (plan.tiles.some(([x, y]) => taken.has(keyOf(x, y)))) return { reason: 'noSpot' };
  const project = {
    kind: plan.kind, x: plan.x, y: plan.y, cost, progress: 0,
    tiles: plan.tiles.map((tile) => [...tile]), access: [...plan.access]
  };
  city.denarii -= cost;
  city.projects.push(project);
  return { project };
}

// Builders at work. True once it is done.
export function advanceProject(project, builders, gameSeconds) {
  const work = WORK[project.kind] * (project.kind === 'road' ? project.tiles.length : 1);
  project.progress = Math.min(100, project.progress + builders * gameSeconds * BUILDER_RATE * 100 / work);
  return project.progress >= 100;
}

export function newResidence(x, y, residents = 0) {
  return { x, y, residents, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 };
}

// The site becomes part of the city. Returns what was added.
export function completeProject(city, project) {
  const index = city.projects.indexOf(project);
  if (index < 0) throw new Error('Unknown project');
  city.projects.splice(index, 1);
  city.built[project.kind] += 1;
  if (project.kind === 'road') {
    const added = project.tiles.map(([x, y]) => ({ x, y }));
    city.roads.push(...added);
    return added;
  }
  if (project.kind === 'housing') {
    const home = newResidence(project.x, project.y);
    city.residences.push(home);
    return home;
  }
  const farm = { kind: FARM_KIND, x: project.x, y: project.y, jobs: FARM_JOBS };
  city.buildings.push(farm);
  return farm;
}
