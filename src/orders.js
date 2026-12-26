// The player's orders (#5): the city picks the spot, the player says yes
// or asks for another, builders walk over and the thing gets built.
// Pure rules on the city state (no Phaser, no DOM). City coordinates.
import { helpOf } from './guests.js';
import { craftOf } from './guild.js';
import { FESTIVAL_SITES, GUARDS, QUAY, artFor, footprint, gardenTiles } from './city-art.js';
import { statueWaits, veteranPost } from './visitors.js';
import { ARCH_MARBLE, BUILDER_RATE, CIRCUS, COSTS, JOBS, LIGHTHOUSE, WORK } from './balance.js';
import { newWorks } from './chains.js';
import { DISTRICTS, DISTRICT_KINDS, areasOf, districtPlan, onRing, inside as insideBox, isDistrict, openDistrict, plannedFor, touches as touchesBox } from './districts.js';
import { hasWall, scenarioOf } from './scenarios.js';
import { decorGivesWay } from './decor.js';
import { riverKind } from './pixel-art.js';
import { PUBLIC_BUILDINGS } from './public.js';
import { DRINKS, SPRING, isBesideWater, refreshWater, waterWays, wetTiles } from './aqueduct.js';

// What the player can order. Prices, footprints and labor follow
// docs/data-standards.md; the public buildings read theirs from
// src/public.js so the two cannot drift apart. A vegetable farm is
// 3x3 in the table but 4x4 here, like the wheat farm, so both farms
// share the outside-the-walls placement and the picture size.
const publicOrder = (kind) => {
  const { cost, tiles, workersRequired, monthlyMaintenance } = PUBLIC_BUILDINGS[kind];
  return { cost, tiles, workersRequired, monthlyMaintenance, inside: true };
};
export const ORDER_SPECS = {
  road: { cost: COSTS.road },
  housing: { cost: COSTS.housing, tiles: [1, 1], inside: true },
  farm: { cost: COSTS.farm, tiles: [4, 4], jobs: JOBS, inside: false },
  'vegetable-farm': { cost: COSTS['vegetable-farm'], tiles: [4, 4], jobs: JOBS, inside: false },
  school: publicOrder('school'),
  bathhouse: publicOrder('bathhouse'),
  library: publicOrder('library'),
  prefecture: publicOrder('prefecture'),
  'small-temple': publicOrder('temple'), // (#72)
  clinic: publicOrder('clinic'),
  // The village on the frontier begins without one (#107). Its picture is
  // 3x3, so the ground is too. `single`: a city has one, and why not two.
  theater: { ...publicOrder('theater'), tiles: [3, 3], single: 'oneTheater' },
  well: { cost: COSTS.well, tiles: [1, 1], jobs: 0, inside: true },
  // Workshops and what they work with (#53). Workshops may stand on either
  // side of the walls; clay is dug by the river.
  'clay-pit': { cost: COSTS['clay-pit'], tiles: [2, 2], jobs: JOBS, inside: false, shore: true },
  workshop: { cost: COSTS.workshop, tiles: [2, 2], jobs: JOBS, inside: null },
  'olive-farm': { cost: COSTS['olive-farm'], tiles: [4, 4], jobs: JOBS, inside: false },
  'oil-press': { cost: COSTS['oil-press'], tiles: [2, 2], jobs: JOBS, inside: null },
  vineyard: { cost: COSTS.vineyard, tiles: [4, 4], jobs: JOBS, inside: false },
  winery: { cost: COSTS.winery, tiles: [2, 2], jobs: JOBS, inside: null },
  // The last goal (#45): the money of four years and three shiploads of
  // marble. A city has one, and it stays (src/demolish.js).
  arch: { cost: COSTS.arch, marble: ARCH_MARBLE, tiles: [3, 3], jobs: 0, inside: true, once: true },
  // The poet's gift (#56): one, for nothing, and back in store when taken down.
  statue: { cost: COSTS.statue, tiles: [1, 1], jobs: 0, inside: true, gift: true },
  // Something big for a rich city (#73). The arena is paid in three parts,
  // each before its stage is built; a city has one, but may take it down.
  arena: { cost: COSTS.arena, stages: 3, tiles: [5, 5], workersRequired: 100, monthlyMaintenance: 3, inside: true, single: 'oneArena' },
  // By the river, outside the walls, paid like the arena (#173).
  lighthouse: { cost: COSTS.lighthouse, stages: 3, tiles: [2, 2], jobs: 0, inside: false, shore: true, single: 'oneLighthouse',
    people: LIGHTHOUSE.people, marble: LIGHTHOUSE.marble, monthlyMaintenance: LIGHTHOUSE.upkeep },
  // East of the walls by the road to Rome, the biggest of all (#174).
  // Its marble comes with every stage (`marblePerStage`), and a city
  // that has seen its ending may build it however few people are left.
  circus: { cost: COSTS.circus, stages: 3, tiles: [8, 4], jobs: 0, inside: false, east: true, single: 'oneCircus',
    people: CIRCUS.people, marble: CIRCUS.marble, marblePerStage: true, monthlyMaintenance: CIRCUS.upkeep },
  fountain: { cost: COSTS.fountain, tiles: [1, 1], workersRequired: 4, monthlyMaintenance: 1, inside: true },
  aqueduct: { cost: COSTS.aqueduct }, // for each tile, see src/aqueduct.js
  // More city (#52), see src/districts.js.
  ...Object.fromEntries(DISTRICT_KINDS.map((kind) => [kind, { cost: COSTS[kind], jobs: 0, once: true }]))
};
export const ORDER_COSTS = Object.fromEntries(
  Object.entries(ORDER_SPECS).map(([kind, { cost }]) => [kind, cost]));
export const ORDER_KINDS = Object.keys(ORDER_SPECS);
export const FARM_KIND = 'wheat-farm';
const ROAD_RUN = 3; // tiles per road order
export { BUILDER_RATE };

// Newcomers and carts arrive here; a road counts only if it leads here.
export const CITY_ENTRY = [19, 9];
const CENTRE = [5.5, 6];
// The ground is drawn as far as this. Behind the new north wall there is
// room for farms again (#52).
const BOUNDS = { west: -10, east: 27, north: -18, south: 30 };
const NORTH_BEFORE = -9;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const keyOf = (x, y) => `${x},${y}`;
const around = (x, y) => SIDES.map(([dx, dy]) => [x + dx, y + dy]);
const isGrass = (x, y) => riverKind(x + 4, y) === 'grass';
const inBounds = (x, y, north) => x >= BOUNDS.west && x <= BOUNDS.east && y >= north && y <= BOUNDS.south
  && x - y <= 34; // the right edge of the picture
const northOf = (city) => (city.built['district-north'] > 0 ? BOUNDS.north : NORTH_BEFORE);
// Within two tiles of the river.
export const nearRiver = ([x, y]) => [-2, -1, 0, 1, 2].some((dx) => [-2, -1, 0, 1, 2].some((dy) => !isGrass(x + dx, y + dy)));
const fromCentre = (x, y) => Math.hypot(x - CENTRE[0], y - CENTRE[1]);

export function roadKeysOf(city) {
  return new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
}

// Every tile something already stands on, or is about to. Trees are not
// here: the builders clear them. `but` leaves out 'roads', 'walls' or
// 'aqueducts': a road may pass under the aqueduct, which itself may cross
// roads and walls (#73).
export function takenTiles(city, ...but) {
  const taken = but.includes('roads') ? new Set() : roadKeysOf(city);
  const add = ([x, y]) => taken.add(keyOf(x, y));
  city.residences.forEach((home) => { add([home.x, home.y]); gardenTiles(home).forEach(add); }); // a villa's garden (#175)
  if (!but.includes('walls')) city.walls.forEach(({ x, y }) => add([x, y]));
  if (!but.includes('aqueducts')) city.aqueducts?.forEach(({ x, y }) => add([x, y]));
  if (city.spring) add(city.spring);
  city.buildings.forEach((building) => footprint(artFor(building), building.x, building.y).forEach(add));
  city.projects.forEach(({ tiles }) => tiles.forEach(add));
  GUARDS.forEach(add);
  if (veteranPost(city)) add(veteranPost(city)); // (#56)
  FESTIVAL_SITES.forEach(add);
  Object.values(QUAY).forEach(add);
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

const inside = (areas, x, y) => areas.some((box) => insideBox(box, x, y));
const touches = (areas, x, y) => areas.some((box) => touchesBox(box, x, y));
export const isInsideWalls = (city, x, y) => inside(areasOf(city), x, y);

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

const tilesOf = (kind, x, y) => {
  const [w, d] = ORDER_SPECS[kind].tiles;
  const tiles = [];
  for (let i = 0; i < w; i += 1) {
    for (let j = 0; j < d; j += 1) tiles.push([x - i, y - j]);
  }
  return tiles;
};

const surveyOf = (city) => ({
  taken: takenTiles(city), roads: reachableRoads(city), heads: roadHeads(city), areas: areasOf(city),
  north: northOf(city), ring: (x, y) => onRing(city, x, y), planned: (x, y) => plannedFor(city, x, y)
});

// The one test for "can this stand here?" (#41): the city's own search
// and the player's finger both go through it. Returns { plan } or
// { reason, tiles }: 'inside', 'outside', 'taken', 'water', 'shore' or 'road'.
// Houses, schools and the like go inside the walls, farms outside; every
// tile on free grass, with a reachable road at the side.
function checkSpot({ taken, roads, heads, areas, north, ring, planned }, kind, x, y) {
  const spec = ORDER_SPECS[kind];
  const tiles = tilesOf(kind, x, y);
  const refuse = (reason) => ({ reason, tiles });
  if (spec.inside && tiles.some((tile) => !inside(areas, ...tile))) return refuse('inside');
  if (spec.inside === false && tiles.some((tile) => touches(areas, ...tile))) return refuse('outside');
  // East of the walls and north of the river, by the road to Rome
  // (#174): not on the ground a later district will need.
  if (spec.east && tiles.some(([tileX, tileY]) => tileX < 20 || tileY > 12)) return refuse('east');
  if (tiles.some((tile) => taken.has(keyOf(...tile)))) return refuse('taken');
  if (tiles.some((tile) => ring(...tile))) return refuse('wallLine'); // a wall will stand here (#58)
  if (tiles.some((tile) => !isGrass(...tile))) return refuse('water');
  if (tiles.some((tile) => !inBounds(...tile, north))) return refuse('road');
  if (spec.shore && !tiles.some(nearRiver)) return refuse('shore');
  const access = roadBeside(tiles, roads);
  if (!access) return refuse('road');
  // Near the centre first; the tile ahead of a dead end stays free so
  // the road can still grow.
  const [w, d] = spec.tiles;
  const rank = fromCentre(x - (w - 1) / 2, y - (d - 1) / 2)
    + (spec.inside && tiles.some((tile) => heads.has(keyOf(...tile))) ? 100 : 0)
    // The ground inside is for homes and what they need.
    + (spec.inside === null && tiles.some((tile) => inside(areas, ...tile)) ? 200 : 0)
    // The city keeps off the ground it may grow into (#52).
    + (!spec.inside && tiles.some((tile) => planned(...tile)) ? 100 : 0);
  return { plan: { kind, x, y, tiles, access, rank } };
}

// Can this stand with its front corner exactly here? For what was drawn
// before (#156): { plan } or { reason, tiles }.
export const spotAt = (city, kind, x, y) => checkSpot(surveyOf(city), kind, x, y);

export function spotPlans(city, kind) {
  const survey = surveyOf(city);
  const [w, d] = ORDER_SPECS[kind].tiles;
  const plans = [];
  const tried = new Set();
  // Only ground beside a road can do, so look there and nowhere else.
  for (const road of survey.roads) {
    const [roadX, roadY] = road.split(',').map(Number);
    for (const [a, b] of around(roadX, roadY)) {
      if (survey.taken.has(keyOf(a, b))) continue;
      for (const [x, y] of tilesOf(kind, a + w - 1, b + d - 1)) {
        const key = keyOf(x, y);
        if (tried.has(key)) continue;
        tried.add(key);
        const { plan } = checkSpot(survey, kind, x, y);
        if (plan) plans.push(plan);
      }
    }
  }
  return plans;
}

// Roads grow straight on from a dead end first; when those are used up
// they branch off the side. A run never lies against another road, so
// blocks of houses fit between streets.
function roadPlans(city, maxTiles) {
  const taken = takenTiles(city, 'aqueducts');
  const allRoads = roadKeysOf(city);
  const roads = reachableRoads(city);
  const areas = areasOf(city);
  const north = northOf(city);
  const plans = [];
  for (const { x, y } of city.roads) {
    if (!roads.has(keyOf(x, y))) continue;
    const links = around(x, y).filter(([a, b]) => allRoads.has(keyOf(a, b)));
    for (const [dx, dy] of SIDES) {
      const tiles = [];
      for (let step = 1; step <= Math.min(ROAD_RUN, maxTiles); step += 1) {
        const tile = [x + dx * step, y + dy * step];
        const previous = keyOf(tile[0] - dx, tile[1] - dy);
        if (!inBounds(...tile, north) || taken.has(keyOf(...tile)) || !isGrass(...tile)) break;
        if (around(...tile).some(([a, b]) => keyOf(a, b) !== previous && allRoads.has(keyOf(a, b)))) break;
        tiles.push(tile);
      }
      if (!tiles.length) continue;
      const own = new Set(tiles.map((tile) => keyOf(...tile)));
      const plots = new Set(tiles.flatMap((tile) => around(...tile))
        .filter(([a, b]) => inside(areas, a, b) && isGrass(a, b)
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
  return kind === 'road' || kind === 'aqueduct' ? ORDER_COSTS[kind] * tileCount : ORDER_COSTS[kind];
}

// Fields for food: the river port has ground for one only (#58).
const isField = (kind) => kind === 'farm' || kind === 'vegetable-farm';
const fieldsOf = (city) => city.buildings.filter(({ kind }) => kind === FARM_KIND || kind === 'vegetable-farm').length
  + city.projects.filter(({ kind }) => isField(kind)).length;

// Is there one already, or a site for it, of what a city may have only one
// of? A theater the city began with was never ordered (#107).
export const hasTheOne = (city, kind) => Boolean(ORDER_SPECS[kind].once || ORDER_SPECS[kind].single)
  && (city.built[kind] > 0 || [...city.projects, ...city.buildings].some((item) => item.kind === kind));

// What keeps the city from ordering this at all, wherever it stands:
// { reason, cost, ... }, or null when it can be paid for.
export function lacks(city, kind, cost = ORDER_COSTS[kind]) {
  const { marble = 0, single, gift, people } = ORDER_SPECS[kind];
  if (gift && !statueWaits(city)) return { reason: 'noStatue', cost };
  if (hasTheOne(city, kind)) return { reason: single ?? 'onlyOne', cost };
  if (people && city.population < people && !(kind === 'circus' && city.endingDay !== null && city.endingDay !== undefined)) {
    return { reason: 'needsPeople', cost, people, population: city.population };
  }
  if (kind === 'city-wall' && hasWall(city)) return { reason: 'onlyOne', cost };
  if (isDistrict(kind) && kind !== 'city-wall' && !hasWall(city)) return { reason: 'needsWall', cost };
  if (isField(kind) && fieldsOf(city) >= scenarioOf(city).fields) return { reason: 'noField', cost };
  if (DISTRICTS[kind]?.after && !(city.built[DISTRICTS[kind].after] > 0)) return { reason: 'needsNorth', cost };
  if (city.denarii < cost) return { reason: 'noMoney', cost };
  const have = Math.floor(city.stock.marble);
  return have < marble ? { reason: 'noMarble', cost, marble, have } : null;
}

// The site, house or building on a tile.
const occupant = (city, x, y) => city.projects.find(({ tiles }) => tiles.some(([a, b]) => a === x && b === y))
  ?? city.residences.find((home) => (home.x === x && home.y === y)
    || gardenTiles(home).some(([a, b]) => a === x && b === y))
  ?? city.buildings.find((building) => footprint(artFor(building), building.x, building.y).some(([a, b]) => a === x && b === y));

// A district has one place. See src/districts.js for the answers.
export const planDistrict = (city, kind) => {
  const { plan, ...refusal } = districtPlan(city, kind, {
    taken: takenTiles(city, 'aqueducts'), roads: reachableRoads(city), thingAt: occupant
  });
  return plan ? { plan: { ...plan, cost: costOf(kind) }, choices: 1 } : refusal;
};

// The builders of an aqueduct work from the nearest street.
function streetNear(roads, tiles) {
  let best = null;
  for (const key of roads) {
    const [x, y] = key.split(',').map(Number);
    const far = Math.min(...tiles.map(([a, b]) => Math.abs(a - x) + Math.abs(b - y)));
    if (!best || far < best.far) best = { far, access: [x, y] };
  }
  return best.access;
}
const aqueductGround = (city) => {
  const taken = takenTiles(city, 'roads', 'walls', 'aqueducts');
  return (x, y) => inBounds(x, y, BOUNDS.north) && !taken.has(keyOf(x, y)) && isGrass(x, y);
};
const waysOf = (city) => (!reachableRoads(city).size ? new Map() : waterWays(city, { free: aqueductGround(city), roads: roadKeysOf(city) }));
const aqueductPlan = (city, tiles) => ({
  kind: 'aqueduct', x: tiles.at(-1)[0], y: tiles.at(-1)[1], tiles, access: streetNear(reachableRoads(city), tiles)
});
// To the fountains and bathhouses still without water, the nearest first;
// with none of those, just inside the walls.
function aqueductPlans(city) {
  const ways = waysOf(city);
  const wet = wetTiles(city);
  const short = (list) => list.filter(Boolean).sort((a, b) => a.length - b.length)[0];
  const thirsty = [
    ...city.buildings.filter(({ kind }) => DRINKS.includes(kind)).map((building) => footprint(artFor(building), building.x, building.y)),
    ...city.projects.filter(({ kind }) => DRINKS.includes(kind)).map(({ tiles }) => tiles)
  ].filter((tiles) => !isBesideWater(city, tiles, wet));
  const found = thirsty.map((tiles) => short(tiles.flatMap(([x, y]) => around(x, y)).map(([x, y]) => ways.get(keyOf(x, y))))).filter(Boolean);
  const areas = areasOf(city);
  const arrived = [...city.aqueducts, ...city.projects.filter(({ kind }) => kind === 'aqueduct').flatMap(({ tiles }) => tiles.map(([x, y]) => ({ x, y })))]
    .some(({ x, y }) => inside(areas, x, y));
  const first = found.length || arrived ? null : short([...ways.values()].filter((tiles) => inside(areas, ...tiles.at(-1))));
  const lines = first ? [first] : found;
  return lines.sort((a, b) => a.length - b.length).map((tiles, rank) => ({ ...aqueductPlan(city, tiles), rank }));
}
function aqueductTo(city, x, y) {
  const tiles = waysOf(city).get(keyOf(x, y));
  if (tiles) return { plan: aqueductPlan(city, tiles) };
  const taken = takenTiles(city, 'roads').has(keyOf(x, y));
  return { reason: taken ? 'taken' : !isGrass(x, y) ? 'water' : 'noWater', tiles: [[x, y]] };
}

// Where the water rises in a city that never had a spring (#73): the usual
// place, or the nearest free ground if something stands there.
export function springFor(city) {
  const taken = takenTiles({ ...city, spring: null });
  const spots = [];
  for (let x = -8; x <= 16; x += 1) for (let y = BOUNDS.north; y <= -13; y += 1) if (!taken.has(keyOf(x, y))) spots.push([x, y]);
  const far = ([x, y]) => Math.abs(x - SPRING[0]) + Math.abs(y - SPRING[1]);
  return spots.sort((a, b) => far(a) - far(b))[0] ?? [...SPRING];
}

// Every spot the city would offer, best first.
export function orderChoices(city, kind) {
  if (isDistrict(kind)) return [planDistrict(city, kind).plan].filter(Boolean);
  const plans = kind === 'road' ? roadPlans(city, Math.floor(city.denarii / ORDER_COSTS.road))
    : kind === 'aqueduct' ? aqueductPlans(city) : spotPlans(city, kind);
  plans.sort((a, b) => a.rank - b.rank || a.x - b.x || a.y - b.y);
  // Multi-tile building spots overlap a lot; "another spot" should
  // visibly move to ground that shares no tile with the spots already
  // offered. Roads keep every plan: two runs sharing a first tile go
  // different ways, and the advisor searches them for one that opens
  // ground for a building.
  const choices = [];
  for (const plan of plans) {
    const overlaps = choices.some((other) => other.tiles
      .some(([a, b]) => plan.tiles.some(([c, d]) => a === c && b === d)));
    if (kind === 'road' || kind === 'aqueduct' || plan.tiles.length === 1 || !overlaps) choices.push(plan);
  }
  return choices.map(({ rank, ...plan }) => ({ ...plan, cost: costOf(kind, plan.tiles.length) }));
}

// The spot the city suggests. `turn` counts how often the player asked
// for another one. Returns { plan, choices } or { reason }.
export function planOrder(city, kind, turn = 0) {
  if (!Object.hasOwn(ORDER_COSTS, kind)) throw new RangeError(`Unknown order: ${kind}`);
  const missing = lacks(city, kind);
  if (missing) return missing;
  if (isDistrict(kind)) return planDistrict(city, kind);
  const choices = orderChoices(city, kind);
  if (!choices.length) return { reason: 'noSpot' };
  return { plan: choices[turn % choices.length], choices: choices.length };
}

// Free ground inside the walls that a road could still get to, as tile
// keys. `extra` tiles count as built on.
export function openGround(city, extra = []) {
  const taken = takenTiles(city);
  extra.forEach(([x, y]) => taken.add(keyOf(x, y)));
  const open = new Set();
  const areas = areasOf(city);
  // A road being laid counts as laid.
  const queue = [...reachableRoads(city)].map((key) => key.split(',').map(Number))
    .concat(city.projects.filter(({ kind }) => kind === 'road').flatMap(({ tiles }) => tiles));
  while (queue.length) {
    for (const [x, y] of around(...queue.pop())) {
      const key = keyOf(x, y);
      if (open.has(key) || taken.has(key) || !inside(areas, x, y) || !isGrass(x, y)) continue;
      open.add(key);
      queue.push([x, y]);
    }
  }
  return open;
}

// How many tiles of road each free tile is from a place where `kind` could
// stand (#52). Lets the city pave toward fields that are still far off.
export function stepsToRoom(city, kind) {
  const survey = surveyOf(city);
  const steps = new Map();
  const free = (x, y) => inBounds(x, y, survey.north) && !survey.taken.has(keyOf(x, y)) && isGrass(x, y);
  let edge = [];
  for (let x = BOUNDS.west; x <= BOUNDS.east; x += 1) {
    for (let y = survey.north; y <= BOUNDS.south; y += 1) {
      const { reason, tiles } = checkSpot(survey, kind, x, y);
      if (reason && (reason !== 'road' || !tiles.every((tile) => free(...tile)))) continue;
      if (tiles.some((tile) => survey.planned(...tile))) continue;
      const own = new Set(tiles.map((tile) => keyOf(...tile)));
      edge.push(...tiles.flatMap((tile) => around(...tile)).filter(([a, b]) => !own.has(keyOf(a, b)) && free(a, b)));
    }
  }
  for (let step = 1; edge.length; step += 1) {
    const next = [];
    for (const [x, y] of edge) {
      if (steps.has(keyOf(x, y))) continue;
      steps.set(keyOf(x, y), step);
      next.push(...around(x, y).filter(([a, b]) => free(a, b)));
    }
    edge = next;
  }
  return steps;
}

// A road to the tile the player pointed at, the shortest way over free
// grass from the nearest road, with as few bends as that allows.
const ROAD_REACH = 24; // tiles in one order
function roadTo(city, x, y) {
  const taken = takenTiles(city, 'aqueducts');
  const roads = reachableRoads(city);
  const north = northOf(city);
  const free = (a, b) => inBounds(a, b, north) && !taken.has(keyOf(a, b)) && isGrass(a, b);
  const refuse = (reason) => ({ reason, tiles: [[x, y]] });
  if (taken.has(keyOf(x, y))) return refuse('taken');
  if (!isGrass(x, y)) return refuse('water');
  if (!inBounds(x, y, north)) return refuse('road');
  // Search outward from the tile. Steps cost 100, a bend 1.
  const best = new Map([[`${x},${y}:`, 0]]);
  let edge = [{ x, y, from: null, side: null, cost: 0, steps: 1 }];
  let found = null;
  while (edge.length && !found) {
    const next = [];
    for (const at of edge) {
      for (const side of SIDES) {
        const [a, b] = [at.x + side[0], at.y + side[1]];
        const cost = at.cost + 100 + (at.side && at.side !== side ? 1 : 0);
        if (roads.has(keyOf(a, b))) {
          if (!found || cost < found.cost) found = { at, access: [a, b], cost };
        } else if (free(a, b) && at.steps < ROAD_REACH) {
          const key = `${a},${b}:${side}`;
          if ((best.get(key) ?? Infinity) <= cost) continue;
          best.set(key, cost);
          next.push({ x: a, y: b, from: at, side, cost, steps: at.steps + 1 });
        }
      }
    }
    edge = next.sort((a, b) => a.cost - b.cost);
  }
  if (!found) return refuse('road');
  const tiles = [];
  for (let { at } = found; at; at = at.from) tiles.push([at.x, at.y]);
  return { plan: { kind: 'road', x, y, tiles, access: found.access } };
}

// The ground for a building at a tile the player points at. Bigger ones may
// stand any way that covers it: take one that works, the most centred first.
export function groundAt(city, kind, x, y) {
  const survey = surveyOf(city);
  const [w, d] = ORDER_SPECS[kind].tiles;
  const fronts = tilesOf(kind, x + w - 1, y + d - 1)
    .sort((a, b) => Math.hypot(a[0] - x - (w - 1) / 2, a[1] - y - (d - 1) / 2)
      - Math.hypot(b[0] - x - (w - 1) / 2, b[1] - y - (d - 1) / 2));
  const tries = fronts.map((front) => checkSpot(survey, kind, ...front));
  return tries.find(({ plan }) => plan) ?? tries[0];
}

// The player points at a tile (#41). Returns { plan } or
// { reason, tiles, cost? }.
export function planAt(city, kind, x, y) {
  if (!Object.hasOwn(ORDER_COSTS, kind)) throw new RangeError(`Unknown order: ${kind}`);
  if (isDistrict(kind)) return planOrder(city, kind); // wherever the player points
  const result = kind === 'road' ? roadTo(city, x, y) : kind === 'aqueduct' ? aqueductTo(city, x, y) : groundAt(city, kind, x, y);
  if (!result.plan) return result;
  const { rank, ...plan } = result.plan;
  const cost = costOf(kind, plan.tiles.length);
  const missing = lacks(city, kind, cost);
  if (missing) return { ...missing, tiles: plan.tiles };
  return { plan: { ...plan, cost } };
}

// Pay and open the building site. The city may have changed since the
// preview, so money and ground are checked again.
export function placeOrder(city, plan) {
  const cost = costOf(plan.kind, plan.tiles.length);
  const missing = lacks(city, plan.kind, cost);
  if (missing) return missing;
  const { marble = 0, stages } = ORDER_SPECS[plan.kind];
  const taken = plan.kind === 'road' || isDistrict(plan.kind) ? takenTiles(city, 'aqueducts')
    : plan.kind === 'aqueduct' ? takenTiles(city, 'roads', 'walls') : takenTiles(city);
  if (plan.tiles.some(([x, y]) => taken.has(keyOf(x, y)))) return { reason: 'noSpot' };
  const project = {
    kind: plan.kind, x: plan.x, y: plan.y, cost, progress: 0,
    tiles: plan.tiles.map((tile) => [...tile]), access: [...plan.access],
    ...(marble ? { marble } : {}),
    ...(stages ? { paid: 1 } : {}),
    ...(plan.streets ? { streets: plan.streets.map((tile) => [...tile]) } : {})
  };
  city.denarii -= cost;
  if (marble) {
    city.stock.marble -= marble;
    if (!ORDER_SPECS[plan.kind].marblePerStage) city.harbour.orders.marble.on = false; // nothing else uses it
  }
  city.projects.push(project);
  decorGivesWay(city, [...project.tiles, ...(project.streets ?? [])]); // (#111)
  return { project };
}

// Builders at work. True once it is done. What is paid in parts (#73)
// stands still at the end of a part until the city can pay the next.
export function advanceProject(project, builders, gameSeconds, city = null) {
  const work = WORK[project.kind] * (project.kind === 'road' || project.kind === 'aqueduct' ? project.tiles.length : 1);
  const { stages = 1, cost, marble = 0, marblePerStage } = ORDER_SPECS[project.kind];
  const paidFor = () => (project.paid ?? stages) / stages * 100;
  // The circus (#174) pays its marble stage by stage; short of either
  // money or marble it simply stands still, and nothing is lost.
  const stageMarble = marblePerStage ? marble : 0;
  if (city && project.progress >= paidFor() && project.paid < stages
    && city.denarii >= cost && Math.floor(city.stock.marble) >= stageMarble) {
    city.denarii -= cost;
    if (stageMarble) {
      city.stock.marble -= stageMarble;
      project.marble = (project.marble ?? 0) + stageMarble;
    }
    project.cost += cost;
    project.paid += 1;
  }
  // Quick mortar (#150): every site a fifth faster.
  project.progress = Math.min(paidFor(), project.progress + builders * gameSeconds * BUILDER_RATE
    * (city ? helpOf(city, 'architect') * craftOf(city, 'building') : 1) * 100 / work);
  return project.progress >= 100;
}

export function newResidence(x, y, residents = 0) {
  return { x, y, residents, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 };
}

export const updateWater = (city) => refreshWater(city, (building) => footprint(artFor(building), building.x, building.y));
// Standing still because the next part is not paid for (#73)?
export const waitsForMoney = (city, { kind, paid, progress }) => paid !== undefined
  && progress >= paid / ORDER_SPECS[kind].stages * 100
  && (city.denarii < ORDER_SPECS[kind].cost
    || (ORDER_SPECS[kind].marblePerStage && Math.floor(city.stock.marble) < ORDER_SPECS[kind].marble));

// The site becomes part of the city. Returns what was added.
export function completeProject(city, project) {
  const index = city.projects.indexOf(project);
  if (index < 0) throw new Error('Unknown project');
  city.projects.splice(index, 1);
  city.built[project.kind] = (city.built[project.kind] ?? 0) + 1;
  if (project.kind === 'road') {
    const added = project.tiles.map(([x, y]) => ({ x, y }));
    city.roads.push(...added);
    return added;
  }
  if (project.kind === 'aqueduct') {
    city.aqueducts.push(...project.tiles.map(([x, y]) => ({ x, y })));
    city.built.aqueduct += project.tiles.length - 1; // counted by the tile, as they are taken down
    updateWater(city);
    return city.aqueducts;
  }
  if (isDistrict(project.kind)) {
    decorGivesWay(city, project.streets ?? []);
    return openDistrict(city, project);
  }
  if (project.kind === 'housing') {
    const home = newResidence(project.x, project.y);
    city.residences.push(home);
    return home;
  }
  const spec = ORDER_SPECS[project.kind];
  const building = {
    kind: project.kind === 'farm' ? FARM_KIND : project.kind,
    x: project.x, y: project.y, access: [...project.access]
  };
  if (spec.workersRequired !== undefined) {
    // A public building: recruiters staff it, the month charges upkeep,
    // and its workersRequired is its jobs (see unemploymentRate).
    building.public = true;
    building.workersRequired = spec.workersRequired;
    building.workersAssigned = 0;
    building.monthlyMaintenance = spec.monthlyMaintenance;
  } else {
    building.jobs = spec.jobs;
    // Kept up by the month without a staff of its own: the lighthouse (#173).
    if (spec.monthlyMaintenance) building.monthlyMaintenance = spec.monthlyMaintenance;
    Object.assign(building, newWorks(building.kind));
  }
  city.buildings.push(building);
  if (DRINKS.includes(building.kind)) updateWater(city);
  return building;
}
