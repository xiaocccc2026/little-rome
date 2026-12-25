// The city grows over its walls (#52): first north, then across the river.
// Pure rules; the order itself goes through src/orders.js like any other.
//
// `box` is the ring of the new wall. A district comes with its wall, its
// gate and one street, so there is something to build along at once.
import { hasWall } from './scenarios.js';

const line = (from, to, tile) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => tile(from + Math.sign(to - from) * i));

const CITY = { west: -4, east: 18, north: -4, south: 12 };
export const DISTRICTS = {
  // Takes the old north wall down: the city becomes one piece. Its gate
  // leads to new farmland.
  'district-north': { box: { west: -4, east: 18, north: -12, south: -4 }, gate: [18, -8], street: line(-2, 18, (x) => [x, -8]) },
  // A wall of its own; the way in is the road to Rome.
  'district-south': {
    after: 'district-north', box: { west: -4, east: 18, north: 21, south: 29 }, gate: [18, 25],
    access: [19, 22], street: [...line(23, 25, (y) => [19, y]), ...line(18, -2, (x) => [x, 25])]
  },
  // The first wall itself, for a village that began without one (#58).
  'city-wall': { box: CITY, ring: true, access: [17, 6], street: [] }
};
export const DISTRICT_KINDS = Object.keys(DISTRICTS);
export const GROWTH = DISTRICT_KINDS.filter((kind) => !DISTRICTS[kind].ring);

// City wall, one piece per tile (#9). It stays on the north bank and
// leaves the farms outside. Two gates: the road to Rome passes the east
// one, the south one faces the dock.
export function startingWalls() {
  const [west, east, north, south] = [-4, 18, -4, 12];
  const special = new Map([
    [`${west},${north}`, 'wall-tower'], [`${east},${north}`, 'wall-tower'],
    [`${west},${south}`, 'wall-tower'], [`${east},${south}`, 'wall-tower'],
    ['4,12', 'wall-tower'], ['11,12', 'wall-tower'], ['12,12', 'wall-gate-x'], ['13,12', 'wall-tower'],
    ['18,5', 'wall-tower'], ['18,6', 'wall-gate-y'], ['18,7', 'wall-tower']
  ]);
  const walls = [];
  const add = (x, y, straight) => walls.push({ kind: special.get(`${x},${y}`) ?? straight, x, y });
  for (let x = west; x <= east; x += 1) { add(x, north, 'wall-x'); add(x, south, 'wall-x'); }
  for (let y = north + 1; y < south; y += 1) { add(west, y, 'wall-y'); add(east, y, 'wall-y'); }
  return walls;
}

export const isDistrict = (kind) => Object.hasOwn(DISTRICTS, kind);

const keyOf = (x, y) => `${x},${y}`;
export const inside = (box, x, y) => x > box.west && x < box.east && y > box.north && y < box.south;
export const touches = (box, x, y) => x >= box.west && x <= box.east && y >= box.north && y <= box.south;
const hasNorth = (city) => city.built['district-north'] > 0;

// The walled parts of the city as they stand.
export function areasOf(city) {
  const north = hasNorth(city) ? DISTRICTS['district-north'].box.north : CITY.north;
  return [{ ...CITY, north }, ...(city.built['district-south'] > 0 ? [DISTRICTS['district-south'].box] : [])];
}
// Where the first wall will stand, as long as there is none (#58).
export const onRing = (city, x, y) => !hasWall(city) && touches(CITY, x, y) && !inside(CITY, x, y);
// Ground a later district will need: the city offers it to nobody else first.
export const plannedFor = (city, x, y) => onRing(city, x, y) || GROWTH
  .some((kind) => !(city.built[kind] > 0) && touches(DISTRICTS[kind].box, x, y));

export const isOldWall = ({ x, y }) => y === CITY.north && x > CITY.west && x < CITY.east;

// The pieces of wall a district adds. The first wall gets a gate wherever
// a road of the city already goes through.
export function newWalls(kind, city = { roads: [] }) {
  if (DISTRICTS[kind].ring) {
    const paved = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
    return startingWalls().map((wall) => (paved.has(keyOf(wall.x, wall.y)) && !wall.kind.startsWith('wall-gate')
      ? { ...wall, kind: wall.y === CITY.north || wall.y === CITY.south ? 'wall-gate-x' : 'wall-gate-y' } : wall));
  }
  const { box: { west, east, north, south }, gate } = DISTRICTS[kind];
  const walls = [];
  const add = (x, y, straight) => {
    const corner = (x === west || x === east) && (y === north || y === south);
    const beside = gate && x === gate[0] && Math.abs(y - gate[1]) === 1;
    const isGate = gate && x === gate[0] && y === gate[1];
    walls.push({ kind: isGate ? 'wall-gate-y' : corner || beside ? 'wall-tower' : straight, x, y });
  };
  for (let x = west; x <= east; x += 1) {
    add(x, north, 'wall-x');
    if (kind !== 'district-north') add(x, south, 'wall-x'); // the north district leans on the old corners
  }
  for (let y = north + 1; y < south; y += 1) {
    add(west, y, 'wall-y');
    add(east, y, 'wall-y');
  }
  return walls;
}

// Tiles to build on that a district adds, its street included.
export function gainOf(kind) {
  const { west, east, north, south } = DISTRICTS[kind].box;
  return (east - west - 1) * (south - north - (kind === 'district-north' ? 0 : 1));
}

// From the streets to the new one: the shortest way north over free
// ground, through a house only where nothing else is left.
const HOUSE = 1000;
function wayNorth(city, { taken, roads }) {
  const { box, street } = DISTRICTS['district-north'];
  const homes = new Map(city.residences.map((home) => [keyOf(home.x, home.y), home]));
  const goal = new Set(street.slice(0, -2).map(([x, y]) => keyOf(x, y)));
  const old = new Set(city.walls.filter(isOldWall).map(({ x, y }) => keyOf(x, y)));
  const cost = (x, y) => {
    const key = keyOf(x, y);
    if (!inside({ ...CITY, north: box.north }, x, y)) return Infinity;
    if (homes.has(key)) return HOUSE + homes.get(key).residents;
    return taken.has(key) && !old.has(key) ? Infinity : 1;
  };
  const best = new Map();
  let edge = [...roads].map((key) => key.split(',').map(Number))
    .filter(([x, y]) => inside(CITY, x, y)).map(([x, y]) => ({ x, y, spent: 0, from: null }));
  edge.forEach(({ x, y }) => best.set(keyOf(x, y), 0));
  let found = null;
  while (edge.length) {
    const next = [];
    for (const at of edge) {
      if (best.get(keyOf(at.x, at.y)) < at.spent) continue;
      if (goal.has(keyOf(at.x, at.y))) {
        if (!found || at.spent < found.spent) found = at;
        continue;
      }
      for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
        const [x, y] = [at.x + dx, at.y + dy];
        const spent = at.spent + cost(x, y);
        if (spent === Infinity || spent >= (best.get(keyOf(x, y)) ?? Infinity)) continue;
        best.set(keyOf(x, y), spent);
        next.push({ x, y, spent, from: at });
      }
    }
    edge = next;
  }
  if (!found) return null;
  const tiles = [];
  let at = found;
  for (; at.from; at = at.from) tiles.unshift([at.x, at.y]);
  return { access: [at.x, at.y], tiles, homes: tiles.map(([x, y]) => homes.get(keyOf(x, y))).filter(Boolean) };
}

// Can the district be built now? { plan } or { reason, tiles, things }:
// `things` are tiles of what has to go first.
export function districtPlan(city, kind, { taken, roads, thingAt }) {
  const district = DISTRICTS[kind];
  const { box } = district;
  if (district.ring) {
    // Only roads can be in the way, and they get a gate.
    const roadsNow = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
    const tiles = newWalls(kind).map(({ x, y }) => [x, y]).filter(([x, y]) => !roadsNow.has(keyOf(x, y)));
    const blocked = tiles.filter(([x, y]) => taken.has(keyOf(x, y)));
    if (blocked.length) return { reason: 'districtWay', tiles: blocked, things: [] };
    return { plan: { kind, x: box.east, y: box.south, tiles, streets: [], access: district.access } };
  }
  const standing = new Set(city.walls.map(({ x, y }) => keyOf(x, y)));
  const ground = [];
  for (let x = box.west; x <= box.east; x += 1) {
    for (let y = box.north; y <= box.south; y += 1) if (!standing.has(keyOf(x, y))) ground.push([x, y]);
  }
  // A road out there simply becomes one of the streets.
  const paved = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
  const inTheWay = ground.filter(([x, y]) => taken.has(keyOf(x, y)) && !paved.has(keyOf(x, y)));
  if (inTheWay.length) {
    // One tile of each thing is enough to name it.
    const things = new Map(inTheWay.map(([x, y]) => [thingAt(city, x, y), [x, y]]));
    return { reason: 'districtFarm', tiles: inTheWay, things: [...things.values()] };
  }
  const way = district.access ? { access: district.access, tiles: [], homes: [] } : wayNorth(city, { taken, roads });
  if (!way) return { reason: 'districtWay', tiles: ground, things: [] };
  if (way.homes.length) {
    const tiles = way.homes.map(({ x, y }) => [x, y]);
    return { reason: 'districtWay', tiles, things: tiles };
  }
  const streets = [...way.tiles, ...district.street].filter(([x, y], index, all) => !paved.has(keyOf(x, y))
    && all.findIndex(([a, b]) => a === x && b === y) === index);
  // The builders start at the street; nobody else may use the ground.
  const tiles = [...streets.filter(([x, y]) => !standing.has(keyOf(x, y))), ...ground.filter(([x, y]) => !paved.has(keyOf(x, y)))]
    .filter(([x, y], index, all) => all.findIndex(([a, b]) => a === x && b === y) === index);
  return { plan: { kind, x: box.east, y: box.south, tiles, streets, access: way.access } };
}

// The wall is up: the district is part of the city.
export function openDistrict(city, { kind, streets }) {
  if (kind === 'district-north') city.walls = city.walls.filter((wall) => !isOldWall(wall));
  const walls = newWalls(kind, city);
  city.walls.push(...walls);
  const paved = new Set(city.roads.map(({ x, y }) => keyOf(x, y)));
  city.roads.push(...streets.filter(([x, y]) => !paved.has(keyOf(x, y))).map(([x, y]) => ({ x, y })));
  return { walls };
}

// A save must have the wall its districts say it has.
export function wallsFit(city) {
  if (!hasWall(city)) return city.walls.length === 0;
  const standing = new Set(city.walls.map(({ x, y }) => keyOf(x, y)));
  return GROWTH.every((kind) => newWalls(kind).every(({ x, y }) => standing.has(keyOf(x, y))) === city.built[kind] > 0)
    && city.walls.some(isOldWall) !== hasNorth(city);
}
