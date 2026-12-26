// Taking things down again (#41): a building site can be called off for
// all its money, a finished thing gives half back. Pure rules on the city
// state. Whatever goes, the population stays the sum of the residents and
// every road the city needs stays in place.
import { artFor, footprint, gardenTiles } from './city-art.js';
import { populationOf } from './game-state.js';
import { FARM_KIND, ORDER_COSTS, ORDER_SPECS, reachableRoads, spotPlans, updateWater } from './orders.js';
import { takeOffBuilt } from './record.js';
import { FIXED_ROUTE_TILES } from './street-life.js';

const keyOf = (x, y) => `${x},${y}`;
const around = (x, y) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
const touchesRoad = (tiles, roads) => tiles.some(([x, y]) => around(x, y).some(([a, b]) => roads.has(keyOf(a, b))));
const half = (cost) => Math.floor(cost / 2);

export const orderOf = ({ kind }) => (kind === FARM_KIND ? 'farm' : kind);
const tilesOfBuilding = (building) => footprint(artFor(building), building.x, building.y);

// Why a building can be neither taken down nor moved (#129), or null. What
// the city started with cannot be ordered again, and routes, saves and the
// harbour count on it. Farms ordered before v0.2.58 kept no access, but
// only ordered ones have jobs of their own.
export function staysPut(building) {
  const spec = ORDER_SPECS[orderOf(building)];
  if ((!building.access && !building.jobs) || !spec) return 'original';
  return spec.once ? 'forever' : null;
}

// The road to Rome and its bridge: x = 19, from the city entry down.
const toRome = ({ x, y }) => x === 19 && y >= 9;

// What stands on a tile: { type: 'site' | 'house' |
// 'building' | 'aqueduct' | 'road' | 'wall', item } or null.
export function thingOn(city, x, y) {
  const at = (item) => item.x === x && item.y === y;
  const covers = (tiles) => tiles.some(([a, b]) => a === x && b === y);
  const site = city.projects.find(({ tiles }) => covers(tiles));
  if (site) return { type: 'site', item: site };
  const house = city.residences.find((home) => at(home)
    || gardenTiles(home).some(([a, b]) => a === x && b === y)); // a villa's garden is the house (#175)
  if (house) return { type: 'house', item: house };
  const building = city.buildings.find((item) => covers(tilesOfBuilding(item)));
  if (building) return { type: 'building', item: building };
  const piece = city.aqueducts.find(at); // over a street or a wall (#73)
  if (piece) return { type: 'aqueduct', item: piece };
  if (city.walls.some(at)) return { type: 'wall', item: city.walls.find(at) };
  const road = city.roads.find(at);
  return road ? { type: 'road', item: road } : null;
}

// A road may go only if nobody needs it: no fixed route crosses it, and
// everything that could reach the city entry still can.
function roadProblem(city, road) {
  if (toRome(road)) return 'toRome';
  if (FIXED_ROUTE_TILES.has(keyOf(road.x, road.y))) return 'route';
  const before = reachableRoads(city);
  const without = { ...city, roads: city.roads.filter((item) => item !== road) };
  const after = reachableRoads(without);
  if (after.size < before.size - 1) return 'cutsRoad';
  const users = [
    ...city.residences.map(({ x, y }) => [[x, y]]),
    ...city.buildings.map(tilesOfBuilding)
  ];
  if (users.some((tiles) => touchesRoad(tiles, before) && !touchesRoad(tiles, after))) return 'cutsHouse';
  if (city.projects.some(({ access: [x, y] }) => x === road.x && y === road.y)) return 'cutsHouse';
  return null;
}

// People from the houses that go move to free places they can walk to;
// the rest leave. Returns [{ home, people }] and how many leave.
function newHomes(city, houses) {
  const roads = reachableRoads(city);
  let left = houses.reduce((sum, { residents }) => sum + residents, 0);
  const moves = [];
  const free = city.residences
    .filter((home) => !houses.includes(home) && touchesRoad([[home.x, home.y]], roads))
    .sort((a, b) => b.residents - a.residents);
  for (const home of free) {
    const people = Math.min(left, home.capacity - home.residents);
    if (people <= 0) continue;
    moves.push({ home, people });
    left -= people;
  }
  return { moves, leaving: left };
}

// Two tiles of one building are still one building.
const once = (things) => things.filter(({ item }, index) => things.findIndex((other) => other.item === item) === index);

// What would happen, before anything does. `things` come from thingOn.
// Returns { tiles, refund, moving, leaving, jobs } or { reason, tiles }.
export function planDemolish(city, picked) {
  const things = once(picked);
  const tiles = things.flatMap(({ type, item }) => (type === 'site' ? item.tiles
    : type === 'building' ? tilesOfBuilding(item)
      : type === 'house' ? [[item.x, item.y], ...gardenTiles(item)] : [[item.x, item.y]]));
  let refund = 0;
  let jobs = 0;
  let marble = 0;
  const standing = [city.projects, city.residences, city.buildings, city.roads, city.walls, city.aqueducts];
  for (const { type, item } of things) {
    // It may be finished, or gone, since the player picked it.
    if (!standing.some((list) => list.includes(item))) return { reason: 'nothing', tiles };
    if (type === 'wall') return { reason: 'wall', tiles };
    if (type === 'site') {
      refund += item.paid ? half(item.cost) : item.cost; // built in parts: half of what was paid (#73)
      marble += item.marble ?? 0;
    }
    if (type === 'house') refund += half(ORDER_COSTS.housing);
    if (type === 'aqueduct') refund += half(ORDER_COSTS.aqueduct);
    if (type === 'road') {
      const reason = roadProblem(city, item);
      if (reason) return { reason, tiles };
      refund += half(ORDER_COSTS.road);
    }
    if (type === 'building') {
      const reason = staysPut(item);
      if (reason) return { reason, tiles };
      refund += half(ORDER_COSTS[orderOf(item)] * (ORDER_SPECS[orderOf(item)].stages ?? 1));
      jobs += item.jobs ?? item.workersRequired ?? 0;
    }
  }
  const houses = things.filter(({ type }) => type === 'house').map(({ item }) => item);
  const { moves, leaving } = newHomes(city, houses);
  return { tiles, refund, marble, jobs, leaving, moving: moves.reduce((sum, { people }) => sum + people, 0) };
}

const drop = (list, item) => list.splice(list.indexOf(item), 1);

// Give back `count` workers: from staffed buildings when homes go, from
// homes when a staffed building goes.
function release(list, field, count) {
  for (const item of [...list].sort((a, b) => b[field] - a[field])) {
    const back = Math.min(count, item[field]);
    item[field] -= back;
    count -= back;
  }
}

// Take the things down. Returns the plan that was carried out, or { reason }.
export function demolish(city, picked) {
  const things = once(picked);
  const plan = planDemolish(city, things);
  if (plan.reason) return plan;
  const houses = things.filter(({ type }) => type === 'house').map(({ item }) => item);
  const { moves } = newHomes(city, houses);
  let workers = houses.reduce((sum, { workersRecruited }) => sum + workersRecruited, 0);
  for (const { home, people } of moves) {
    home.residents += people;
    const keep = Math.min(workers, people);
    home.workersRecruited += keep;
    workers -= keep;
  }
  if (workers > 0) release(city.buildings.filter((building) => building.public), 'workersAssigned', workers);
  for (const { type, item } of things) {
    if (type === 'site') drop(city.projects, item);
    if (type === 'house') drop(city.residences, item);
    if (type === 'aqueduct') {
      drop(city.aqueducts, item);
      takeOffBuilt(city, 'aqueduct');
    }
    if (type === 'road') {
      drop(city.roads, item);
      const roads = reachableRoads(city);
      for (const building of city.buildings) {
        if (building.access?.[0] !== item.x || building.access[1] !== item.y) continue;
        building.access = tilesOfBuilding(building).flatMap(([x, y]) => around(x, y))
          .find(([x, y]) => roads.has(keyOf(x, y))) ?? building.access;
      }
    }
    if (type === 'building') {
      drop(city.buildings, item);
      // Goals count what stands, so "a second school" means two at once.
      takeOffBuilt(city, orderOf(item));
      if (item.workersAssigned) release(city.residences, 'workersRecruited', item.workersAssigned);
    }
  }
  updateWater(city);
  city.denarii += plan.refund;
  city.stock.marble += plan.marble;
  city.population = populationOf(city);
  return plan;
}

// No room for a building the city wants? The spot that would need the
// fewest houses gone, then the fewest people moved. A thing the city
// builds once may also take the place of what the player built (#45).
// Returns things for planDemolish, or null.
export function clearingFor(city, kind) {
  const spec = ORDER_SPECS[kind];
  // The lighthouse (#173): the few shore plots are often under a farm or
  // the clay pit by the time the city is big enough. A farm goes first:
  // the city has others, and the clay chain has only the one pit.
  if (kind === 'lighthouse' || kind === 'circus') {
    // The circus (#174) likewise: the east ground is often under a farm
    // by the time the city is big enough for 8x4.
    return cheapestClearing(city, kind, city.buildings.filter((item) => item.access
      && ORDER_SPECS[orderOf(item)]?.inside === false && !staysPut(item)));
  }
  if (!spec?.inside || kind === 'housing' || spec.gift || spec.stages) return null;
  return cheapestClearing(city, kind, []) ?? (spec.once
    ? cheapestClearing(city, kind, city.buildings.filter((item) => item.access && ORDER_SPECS[orderOf(item)]?.inside)) : null);
}

function cheapestClearing(city, kind, buildings) {
  const standing = new Map(city.residences.map((item) => [keyOf(item.x, item.y), { type: 'house', item }]));
  for (const item of buildings) {
    const thing = { type: 'building', item };
    tilesOfBuilding(item).forEach((tile) => standing.set(keyOf(...tile), thing));
  }
  const open = { ...city, residences: [], buildings: city.buildings.filter((item) => !buildings.includes(item)) };
  let best = null;
  for (const { tiles } of spotPlans(open, kind)) {
    const inTheWay = [...new Set(tiles.map((tile) => standing.get(keyOf(...tile))).filter(Boolean))];
    if (!inTheWay.length) continue;
    const score = inTheWay.reduce((sum, { type, item }) => sum + (type === 'house' ? 1000 + item.residents : item.kind === 'clay-pit' ? 8000 : 4000), 0);
    if (!best || score < best.score) best = { score, inTheWay };
  }
  return best?.inTheWay ?? null;
}
