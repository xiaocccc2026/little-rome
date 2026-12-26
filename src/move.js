// Moving a building for a fee (#129): the ground follows the same rules as
// a new order, but the thing keeps all it holds and works at once. Only what
// the player ordered may move, and houses, with the people in them. Pure
// rules on the city state.
import { decorGivesWay } from './decor.js';
import { orderOf, staysPut, thingOn } from './demolish.js';
import { ORDER_COSTS, ORDER_SPECS, groundAt, takenTiles, updateWater } from './orders.js';
import { tilesOfBuilding } from './services.js';
import { veteranPost } from './visitors.js';

const SHARE = 4; // a quarter of what it costs to build
const LEAST = 5;

const isHome = (item) => item.residents !== undefined;
export const kindOf = (item) => (isHome(item) ? 'housing' : orderOf(item));
export const tilesOf = (item) => (isHome(item) ? [[item.x, item.y]] : tilesOfBuilding(item));
export function moveCost(item) {
  const kind = kindOf(item);
  return Math.max(LEAST, Math.floor(ORDER_COSTS[kind] * (ORDER_SPECS[kind].stages ?? 1) / SHARE));
}

// The city as if this one thing were not there, so that it may shift by a
// tile onto its own old place.
const without = (city, item) => ({
  ...city,
  residences: city.residences.filter((other) => other !== item),
  buildings: city.buildings.filter((other) => other !== item)
});
// Has something else come to stand on these tiles? The veteran steps aside
// for whatever comes back to where he stands now (#56).
export function isTaken(city, tiles, ...but) {
  const taken = takenTiles(city, ...but);
  taken.delete(String(veteranPost(city)));
  return tiles.some((tile) => taken.has(String(tile)));
}

// Why it must stay where it is: 'nothing' (gone by now), 'fire', 'original'
// or 'forever'; else null.
export function whyNotMove(city, item) {
  if (!city.residences.includes(item) && !city.buildings.includes(item)) return 'nothing';
  if (item.fire) return 'fire'; // or under repair
  if (isHome(item) && item.villa) return 'villa'; // a garden does not move (#175)
  return isHome(item) ? null : staysPut(item);
}

// To the tile the player points at. Returns { plan: { building, kind, x, y,
// tiles, access, cost } } or { reason, tiles, cost? }.
export function planMove(city, building, x, y) {
  const stays = whyNotMove(city, building);
  if (stays) return { reason: stays, tiles: [[x, y]] };
  const kind = kindOf(building);
  const { plan, ...refusal } = groundAt(without(city, building), kind, x, y);
  if (!plan) return refusal;
  const { tiles, access } = plan;
  if (plan.x === building.x && plan.y === building.y) return { reason: 'same', tiles };
  const cost = moveCost(building);
  if (city.denarii < cost) return { reason: 'noMoney', cost, tiles };
  return { plan: { building, kind, x: plan.x, y: plan.y, tiles, access, cost } };
}

// Put it down somewhere else. Carts find a building by its place, so they
// have to hear of the new one.
function put(city, building, { x, y, access }) {
  const old = { x: building.x, y: building.y };
  for (const delivery of city.deliveries) {
    for (const end of ['from', 'to']) {
      const place = delivery[end];
      if (place.kind === building.kind && place.x === old.x && place.y === old.y) delivery[end] = { ...place, x, y };
    }
  }
  Object.assign(building, { x, y });
  decorGivesWay(city, tilesOf(building)); // (#111)
  if (access) building.access = [...access];
  else delete building.access;
  updateWater(city);
}

// Pay the fee and move. The city may have changed since the preview, so
// money and ground are checked again. Returns { building, cost, from,
// oldTiles, tiles }, where `from` is what moveBack needs, or { reason }.
export function moveBuilding(city, { building, x, y, tiles, access, cost }) {
  const reason = whyNotMove(city, building) ?? (isTaken(without(city, building), tiles) ? 'taken' : null);
  if (reason) return { reason, tiles };
  if (city.denarii < cost) return { reason: 'noMoney', cost, tiles };
  const from = { x: building.x, y: building.y, access: building.access };
  const oldTiles = tilesOf(building);
  city.denarii -= cost;
  put(city, building, { x, y, access: isHome(building) ? undefined : access });
  return { building, cost, from, oldTiles, tiles };
}

// The way back, with the whole fee (src/undo.js).
export function whyNotBack(city, { building, oldTiles }) {
  return whyNotMove(city, building) ?? (isTaken(without(city, building), oldTiles) ? 'taken' : null);
}
export function moveBack(city, { building, cost, from }) {
  put(city, building, from);
  city.denarii += cost;
}

// --- What the order bar is about while something moves: { move: true },
// then { move, type, building }, then with a `plan` or a `reason` too.

// `thing` comes from thingOn, or is the house or building itself.
export function pickForMove(city, thing) {
  if (!thing) return { move: true };
  const { type, item } = thing.item ? thing : { type: isHome(thing) ? 'house' : 'building', item: thing };
  const reason = type === 'house' || type === 'building' ? whyNotMove(city, item) : 'fixed';
  return reason ? { move: true, reason } : { move: true, type, building: item };
}

// A tap picks the building first, then the ground for it.
export function tapForMove(city, { type, building }, { x, y }, thing) {
  if (!building) {
    const picked = thing ?? thingOn(city, x, y);
    return picked ? pickForMove(city, picked) : { move: true, reason: 'nothing' };
  }
  return { move: true, type, building, ...planMove(city, building, x, y) };
}

// What the map shows for it: where it stands now, until there is a new place.
export function movePreview({ building, plan, reason, tiles }) {
  if (plan) return plan;
  if (!building) return null;
  if (reason) return { kind: kindOf(building), tiles, refused: true };
  return { kind: kindOf(building), x: building.x, y: building.y, tiles: tilesOf(building) };
}

const OWN_WORDS = ['nothing', 'fire', 'original', 'forever', 'fixed', 'same', 'villa'];
export function moveLine({ type, building, plan, reason, cost }, { t, fill, nameOf }) {
  const why = reason && (OWN_WORDS.includes(reason) ? t(`moveNot_${reason}`) : fill(`spot_${reason}`, { cost }));
  if (!building) return why ?? t('movePick');
  const thing = nameOf({ type, item: building });
  if (why) return `${thing} · ${why}`;
  return fill(plan ? 'moveThing' : 'moveWhere', { thing, cost: plan?.cost ?? moveCost(building) });
}
