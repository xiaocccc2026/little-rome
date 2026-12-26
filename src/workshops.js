// Clay to pottery, olives to oil, grapes to wine (#53). Every load is
// somewhere: on a pile, on a cart, in a batch or on a shelf, so what goes
// in is what comes out. Pure rules on the city state.
import { scenarioOf } from './scenarios.js';
import { craftOf } from './guild.js';
import { artFor, footprint } from './city-art.js';
import { CHAINS, chainOf, isSite, isWorkshop, newWorks } from './chains.js';
import { reachableRoads } from './orders.js';
import { roomFor } from './warehouse-stock.js';

export const BATCH = 5; // loads of raw goods in, as many finished goods out
export const BATCH_DAYS = 6;
export const LOAD = 5; // loads on one cart
export const PILE = 10; // room beside a site, and for each kind in a workshop
export const SITE_PER_DAY = 1; // loads
export const CART_TILES_PER_DAY = 2.8; // the pace of everyone in the street
export const HANDS = 10; // people in each
// Better houses use a little of each good; from which level (0 to 7).
export const USED_FROM = Object.freeze({ pottery: 5, oil: 6, wine: 7 });
const USED_PER_DAY = 0.01; // loads a house

const isWorks = ({ kind }) => isSite(kind) || isWorkshop(kind);

// Older saves (up to v0.2.68) know the workshop and the vineyard, not what
// is in them. The workshop has clay for two batches to begin with.
export const STARTING_CLAY = 10;
export function startWorks(city) {
  for (const building of city.buildings.filter(isWorks)) {
    const fresh = newWorks(building.kind);
    if ('raw' in fresh && building.raw === undefined && building.kind === 'workshop' && building.jobs === undefined) {
      fresh.raw = STARTING_CLAY;
    }
    for (const [key, value] of Object.entries(fresh)) if (building[key] === undefined) building[key] = value;
  }
  city.deliveries ??= [];
}

// How many people each works has. Public buildings hire first; then the
// works in the order they were built, until nobody is left.
export function handsIn(city) {
  let left = Math.floor(city.population / 2)
    - city.buildings.reduce((sum, { workersAssigned = 0 }) => sum + workersAssigned, 0);
  return new Map(city.buildings.filter(isWorks).map((building) => {
    const hands = Math.max(0, Math.min(HANDS, left));
    left -= hands;
    return [building, hands];
  }));
}

const isTo = (building) => ({ to }) => to.kind === building.kind && to.x === building.x && to.y === building.y;
const comingTo = (city, building) => city.deliveries.filter(isTo(building)).reduce((sum, { amount }) => sum + amount, 0);
const comingIn = (city, good) => city.deliveries
  .filter((delivery) => delivery.good === good && delivery.to.kind === 'warehouse').reduce((sum, { amount }) => sum + amount, 0);
const shelfOpen = (city, good) => roomFor(city.stock, good, scenarioOf(city).shelves) - comingIn(city, good) >= LOAD;
// The workshop that needs these raw goods most, or null.
const takerOf = (city, workshop) => city.buildings
  .filter((building) => building.kind === workshop && !building.fire)
  .map((building) => ({ building, has: building.raw + comingTo(city, building) }))
  .filter(({ has }) => has + LOAD <= PILE)
  .sort((a, b) => a.has - b.has)[0]?.building ?? null;

// What one works is doing: 'fire', 'hands' (too few), 'full' (nowhere to
// put more), 'raw' (nothing to work with) or 'working'. For a full site,
// 'noWorkshop' when nobody makes anything of it yet.
export function worksState(city, building, hands = handsIn(city).get(building)) {
  if (building.fire) return 'fire';
  if (hands < HANDS / 2) return 'hands';
  if (isSite(building.kind)) {
    if (building.store < PILE) return 'working';
    const { workshop } = chainOf(building.kind);
    return city.buildings.some(({ kind }) => kind === workshop) ? 'full' : 'noWorkshop';
  }
  if (building.batch !== null) return 'working';
  if (building.made + BATCH > PILE) return 'full';
  return building.raw < BATCH ? 'raw' : 'working';
}

// Days until the batch in hand is done, at the pace of the people there.
export const daysLeft = (building, hands) => Math.max(1, Math.ceil(building.batch * HANDS / Math.max(1, hands)));

// The road tiles from one place to another, or null. A place off the
// road, like the first vineyard, uses the road nearest to it.
export function cartPath(city, from, to) {
  const roads = [...reachableRoads(city)].map((key) => key.split(',').map(Number));
  const tilesOf = (place) => {
    const building = city.buildings.find(({ kind, x, y }) => kind === place.kind && x === place.x && y === place.y);
    return building ? footprint(artFor(building), place.x, place.y) : [[place.x, place.y]];
  };
  const nearest = (place) => {
    const tiles = tilesOf(place);
    let best = null;
    let least = Infinity;
    for (const road of roads) {
      const away = Math.min(...tiles.map(([x, y]) => Math.abs(x - road[0]) + Math.abs(y - road[1])));
      if (away < least) [least, best] = [away, road];
    }
    return best;
  };
  const [start, end] = [nearest(from), nearest(to)];
  if (!start) return null;
  const known = new Set(roads.map(String));
  const before = new Map([[String(end), null]]);
  const queue = [end];
  for (const at of queue) {
    if (String(at) === String(start)) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = [at[0] + dx, at[1] + dy];
      if (!known.has(String(next)) || before.has(String(next))) continue;
      before.set(String(next), at);
      queue.push(next);
    }
  }
  const path = [];
  for (let at = start; at; at = before.get(String(at))) path.push(at);
  return path;
}

const placeOf = ({ kind, x, y }) => ({ kind, x, y });
function send(city, good, from, to) {
  const path = cartPath(city, from, to);
  if (!path) return false;
  const days = Math.max(1, path.length / CART_TILES_PER_DAY);
  city.deliveries.push({ good, amount: LOAD, from: placeOf(from), to: placeOf(to), days, left: days });
  return true;
}

function arrive(city, delivery) {
  const { good, amount, to } = delivery;
  if (to.kind === 'warehouse') {
    if (roomFor(city.stock, good, scenarioOf(city).shelves) < amount) return false; // waits at the door
    city.stock[good] += amount;
    return true;
  }
  const workshop = city.buildings.find((building) => isTo(building)(delivery));
  if (!workshop) {
    // Taken down on the way: to another one, or lost with it.
    const other = takerOf(city, to.kind);
    if (!other) return true;
    Object.assign(delivery, { to: placeOf(other), left: delivery.days });
    return false;
  }
  workshop.raw += amount;
  return true;
}

// Let `days` go by, at most one: a call may finish one batch per workshop.
export function advanceWorkshops(city, days) {
  if (!Number.isFinite(days) || days < 0) throw new RangeError('days must be finite and >= 0');
  const hands = handsIn(city);
  for (const [building, people] of hands) {
    if (building.fire || people < HANDS / 2) continue;
    const work = days * people / HANDS * craftOf(city, 'workshops'); // the guild seal (#150)
    if (isSite(building.kind)) {
      building.store = Math.max(building.store, Math.min(PILE, building.store + work * SITE_PER_DAY));
      continue;
    }
    if (building.batch === null && building.raw >= BATCH && building.made + BATCH <= PILE) {
      building.raw -= BATCH;
      building.batch = BATCH_DAYS;
    }
    if (building.batch === null) continue;
    building.batch -= work;
    if (building.batch > 0) continue;
    building.batch = null;
    building.made += BATCH;
  }
  city.deliveries = city.deliveries.filter((delivery) => {
    delivery.left = Math.max(0, delivery.left - days);
    return delivery.left > 0 || !arrive(city, delivery);
  });
  const warehouse = city.buildings.find(({ kind }) => kind === 'warehouse');
  for (const building of hands.keys()) {
    if (building.fire) continue;
    const { good, raw, workshop } = chainOf(building.kind);
    if (isSite(building.kind)) {
      const taker = building.store >= LOAD && takerOf(city, workshop);
      if (taker && send(city, raw, building, taker)) building.store -= LOAD;
    } else if (building.made >= LOAD && shelfOpen(city, good) && send(city, good, building, warehouse)) {
      building.made -= LOAD;
    }
  }
  for (const [good, level] of Object.entries(USED_FROM)) {
    const homes = city.residences.filter((home) => home.residents > 0 && home.level >= level).length;
    city.stock[good] = Math.max(0, city.stock[good] - homes * USED_PER_DAY * days);
  }
}

// Goods the market can hand out today.
export const goodsAtHand = (city) => new Set(Object.keys(USED_FROM).filter((good) => city.stock[good] >= 1));

// The next building a chain is short of, the first chain first: what is
// dug or grown, then where it is worked. null when all three run.
// `sets` asks for every chain that many times (#58).
export function nextWorks(city, goods = CHAINS.map(({ good }) => good), sets = 1) {
  const count = (kind) => [...city.buildings, ...city.projects].filter((item) => item.kind === kind).length;
  for (let set = 1; set <= sets; set += 1) {
    for (const { good, site, workshop } of CHAINS) {
      if (!goods.includes(good)) continue;
      const kind = [site, workshop].find((item) => count(item) < set);
      if (kind) return kind;
    }
  }
  return null;
}

const isAmount = (value) => Number.isFinite(value) && value >= 0;
const isPlace = (place) => Boolean(place) && typeof place.kind === 'string' && Number.isInteger(place.x) && Number.isInteger(place.y);
const CARRIED = CHAINS.flatMap(({ good, raw }) => [good, raw]);
export const isWorksState = (city) => Array.isArray(city.deliveries)
  && city.deliveries.every(({ good, amount, from, to, days, left }) => CARRIED.includes(good) && isAmount(amount)
    && isPlace(from) && isPlace(to) && days > 0 && isAmount(left))
  && city.buildings.filter(isWorks).every((building) => (isSite(building.kind) ? isAmount(building.store)
    : isAmount(building.raw) && isAmount(building.made) && (building.batch === null || isAmount(building.batch))));
