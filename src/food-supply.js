// How long the food lasts (#179): the one estimate the warning over the
// map, the advisor, the clock, newcomers and the ship's automatic wheat
// all read, so they can never disagree about whether the city is hungry.
// Pure rules; the words live in src/i18n.js.
//
// This sits apart from guidance/events/harbour on purpose: guidance reads
// the harbour, events reads the game state, and the harbour reads this.
// Keeping the estimate here (it only needs the fields, the calendar and
// the standing orders) avoids those three importing each other in a ring.
import { ARRIVALS, PAVED, RATIONS_PER_SACK, ROUTES } from './balance.js';
import { GRANARY_CAPACITY, foodPerMonth } from './game-state.js';
import { harvestFactor } from './harvests.js';
import { scenarioOf } from './scenarios.js';
import { GOODS } from './trade.js';

// Months of food left when the warning over the map appears, and when the
// automatic wheat (below) starts buying. One number for both: the ship
// starts helping at the same moment the player is told.
export const FOOD_WARNING_MONTHS = 3;
const MONTH_DAYS = 30;

// Months until the granary is empty, walking the next settlements one by
// one. A drought or a good harvest is known from its signs
// (src/harvests.js, yearDay 145) before it reaches the granary (the
// settlements inside yearDay 181-240), so those settlements bring in
// YIELD[kind] of usual here exactly as they will in the monthly
// settlement. That is what puts a foreseen drought into the months left
// during the warning month, before it bites -- and only for as long as
// it lasts: after the window the usual rate takes over, so a good
// harvest cannot hide a shortage for ever either. An unforeseeable
// harvest (no signs yet) counts as usual, as it should. Six settlements
// cover signs to window's end; beyond them the usual shortfall, if any,
// empties what is left at a steady rate.
const SETTLEMENTS_AHEAD = 6;
function monthsUntilEmpty(city, stock, netAt, usualShortfall) {
  if (stock <= 0) return 0;
  const nextSettlement = Math.floor((city.gameDay - 1) / MONTH_DAYS) * MONTH_DAYS + MONTH_DAYS + 1;
  let left = stock;
  for (let month = 0; month < SETTLEMENTS_AHEAD; month += 1) {
    const net = netAt(harvestFactor({ gameDay: nextSettlement + month * MONTH_DAYS, stories: city.stories }));
    if (net < 0 && left + net <= 0) return month + left / -net;
    left = Math.min(GRANARY_CAPACITY, left + net);
  }
  return usualShortfall > 0 ? SETTLEMENTS_AHEAD + left / usualShortfall : Infinity;
}

// Sacks of wheat a ship could really bring this month, money-wise
// (#179): the treasury plus what the same ship pays for the goods it
// takes away, since sales settle before purchases (src/harbour.js).
// Bonuses on sales are left out, so this never promises more than the
// plain prices bring. A city with no money and nothing to sell can
// afford none, however full a load the automatic wheat wants.
export function wheatSacksAffordable(city) {
  const sales = Object.entries(GOODS).reduce((sum, [good, { way, price, quota }]) => {
    const order = city.harbour.orders[good];
    if (way !== 'sell' || !order.on) return sum;
    const sold = Math.max(0, Math.min(order.amount, quota, Math.floor(city.stock[good] - (order.keep ?? 0))));
    return sum + sold * price;
  }, 0);
  return Math.floor((Math.max(0, city.denarii) + sales) / GOODS.wheat.price);
}

// Rations a month the carts bring (the grain town, src/neighbours.js).
// Written from the same numbers the carts themselves use.
const foodByRoad = (city) => Object.entries(ROUTES).reduce((sum, [id, route]) => {
  const town = city.routes.towns[id];
  return sum + (route.good === 'wheat' && town.open && town.on
    ? Math.floor(route.quota * (town.paved ? PAVED.carts : 1)) * RATIONS_PER_SACK : 0);
}, 0);

// The estimate. `lost` is the monthly rations of farms about to go
// (src/guidance.js asks whether everyone still eats without them).
// `bought` is what the player has ordered by ship and road; `auto` is
// what the automatic wheat will add on top (see autoWheatSacks), counted
// here so a city the ship is already saving is not warned about, slowed
// down, or emptied of newcomers. `shortfall` is rations a month the city
// lacks at the usual harvest (negative: a surplus) -- the structural
// rate the advisor and newcomers react to -- while `months` walks the
// coming settlements, foreseen drought or good harvest included, so the
// warning and the clock react to the harvest that is actually coming.
// `baseShortfall`/`baseMonths` are the same before the automatic wheat:
// they are what decides whether it buys at all, so the decision never
// depends on itself.
export function foodOutlook(city, lost = 0) {
  const { produced: grown, eaten } = foodPerMonth(city);
  const produced = grown - lost;
  const { on, amount } = city.harbour.orders.wheat;
  const ships = scenarioOf(city).ships;
  // What a ship can really unload (#179): no more than the city can pay
  // for, and no more than the granary has room for, exactly as the
  // trade itself is capped (src/harbour.js). Counting a full load for
  // a city with no money hid the warning until the granary was empty.
  const affordable = wheatSacksAffordable(city);
  const room = Math.max(0, Math.floor((GRANARY_CAPACITY - city.foodStock) / RATIONS_PER_SACK));
  const manualSacks = on ? Math.min(amount, GOODS.wheat.quota) : 0;
  const byShip = Math.min(manualSacks, affordable, room) * RATIONS_PER_SACK * ships;
  const bought = byShip + foodByRoad(city);
  const baseShortfall = eaten - produced - bought;
  const baseMonths = monthsUntilEmpty(city, city.foodStock,
    (factor) => produced * factor + bought - eaten, baseShortfall);
  const autoSacks = Math.min(autoWheatSacks(city, baseMonths), affordable, room);
  const auto = Math.max(0, autoSacks * RATIONS_PER_SACK * ships - byShip);
  const shortfall = baseShortfall - auto;
  // What the ship is committed to bring once it starts (the automatic
  // wheat, or the player's own order), even
  // while the granary is still full enough that it has not started: the
  // advisor and newcomers judge the city by that, not by this month.
  // Money caps it (a broke city is not being saved), granary room does
  // not: by the time it starts, eating has made the room.
  const committedSacks = Math.min(city.harbour.autoWheat ? GOODS.wheat.quota : manualSacks, affordable);
  const committed = Math.max(0, committedSacks * RATIONS_PER_SACK * ships - byShip);
  return {
    produced, eaten, bought, auto, autoSacks, affordable,
    baseShortfall, baseMonths, shortfall, committedShortfall: baseShortfall - committed,
    months: monthsUntilEmpty(city, city.foodStock,
      (factor) => produced * factor + bought + auto - eaten, shortfall)
  };
}

// Sacks a ship the automatic wheat wants (#179): a full load, but only
// while it is switched on (default off, src/trade.js) and the food would
// otherwise run out within the warning horizon. A manual order already
// covering that is never reduced: the ship takes the larger of the two
// (src/harbour.js), and `auto` above only counts the part beyond it.
// Money and granary room still cap what really changes hands, exactly as
// for a manual order; the estimate above counts only that capped part.
export function autoWheatSacks(city, baseMonths = foodOutlook(city).baseMonths) {
  return city.harbour.autoWheat && baseMonths < FOOD_WARNING_MONTHS ? GOODS.wheat.quota : 0;
}

export const foodMonthsLeft = (city) => foodOutlook(city).months;
// Under a month left: the clock slows down so the player can act
// (src/events.js). An empty granary counts while the city is short --
// but not while its fields already grow more than it eats and the next
// settlement refills it.
export function foodRunsOutSoon(city) {
  const { months, shortfall } = foodOutlook(city);
  return months < 1 && (city.foodStock > 0 || shortfall > 0);
}

// How much slower newcomers come when the city eats more than it grows
// and buys (#179): in proportion to what is missing, so word gets round
// as soon as there is a shortfall instead of only when the granary is
// nearly empty. A city that feeds itself is untouched (exactly 1), and
// even a city growing nothing still gets a trickle, never a full stop.
// The usual harvest decides, not a foreseen drought: a bad season is
// not a reason to stop moving to a city that otherwise feeds itself.
export function arrivalFoodFactor(city) {
  const { eaten, committedShortfall: shortfall } = foodOutlook(city);
  if (eaten <= 0 || shortfall <= 0) return 1;
  return Math.max(ARRIVALS.leastWhenHungry, (eaten - shortfall) / eaten);
}
