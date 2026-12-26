// The merchant ship (#42): when it comes, what it would trade, and the
// one moment it pays. Money and goods move together when the ship casts
// off, never at the end of the month as well. Pure rules; the picture is
// src/harbour-view.js, the sheet src/trade-sheet.js.
import { blessingOf } from './blessings.js';
import { autoWheatSacks } from './food-supply.js';
import { craftOf } from './guild.js';
import { RATIONS_PER_SACK } from './balance.js';
import { scenarioOf } from './scenarios.js';
import { GRANARY_CAPACITY, SECONDS_PER_DAY } from './game-state.js';
import { GOODS, calculateMonthlyTradeNet, calculateTradeValue } from './trade.js';
import { noteSales } from './visitors.js';
import { roomFor } from './warehouse-stock.js';

export const MONTH_DAYS = 30;
// Days into the month. The ship is a matter of the date alone, so a save
// made while it lies at the dock opens with it still there. With the
// lighthouse standing (#173) it comes a day earlier and leaves a day
// later: the docked days grow by two, the sailing days stay the same.
export const SHIP_DAYS = { in: 4, docked: 12, out: 20, away: 28 };
export const hasLighthouse = (city) => city.buildings.some(({ kind }) => kind === 'lighthouse');
export const shipDays = (city) => (hasLighthouse(city)
  ? { in: SHIP_DAYS.in - 1, docked: SHIP_DAYS.docked - 1, out: SHIP_DAYS.out + 1, away: SHIP_DAYS.away + 1 }
  : SHIP_DAYS);
export { RATIONS_PER_SACK };
const BONUS = 0.2;
const YEAR = 360;

const dayOf = (city) => city.elapsedGameSeconds / SECONDS_PER_DAY;

// The river port has two ships, half a month apart (#58).
const shipsOf = (city) => scenarioOf(city).ships;
const cycleOf = (city) => MONTH_DAYS / shipsOf(city);

// Where a ship is: `at` runs 0..1 through the phase, `days` is how long
// until it docks (or, when docked, until it leaves).
function whereIs(started, index, cycle, days) {
  // The second ship has not come before its first half month.
  const day = started < index * cycle ? 0 : (started - index * cycle) % MONTH_DAYS;
  const phase = day < days.in || day >= days.away ? 'away'
    : day < days.docked ? 'in'
      : day < days.out ? 'docked' : 'out';
  const ends = { in: days.docked, docked: days.out, out: days.away }[phase];
  const at = phase === 'away' ? 0 : (day - days[phase]) / (ends - days[phase]);
  const next = phase === 'docked' ? days.out : days.docked;
  return { phase, at, days: Math.max(1, Math.ceil(next - day + (next > day ? 0 : MONTH_DAYS))) };
}
export const shipsAt = (city) => Array.from({ length: shipsOf(city) }, (_, index) => whereIs(dayOf(city), index, cycleOf(city), shipDays(city)));
// The one that matters now: at the dock, or else the next to arrive.
export const shipAt = (city) => shipsAt(city)
  .sort((a, b) => (b.phase === 'docked') - (a.phase === 'docked') || a.days - b.days)[0];

// What a ship leaving now would do, good by good: `amount` is what really
// changes hands and `limit` why it is less than asked. Sales come first,
// so their money can pay for what is bought.
export function tradePlan(city) {
  let money = Math.max(0, city.denarii);
  const stock = { ...city.stock };
  const rows = [];
  for (const [good, { way, price, quota }] of Object.entries(GOODS)) {
    const order = city.harbour.orders[good];
    // The automatic wheat (#179) wants a full load when the food runs
    // low; a manual order is never reduced by it, only topped up.
    const auto = good === 'wheat' ? autoWheatSacks(city) : 0;
    const wanted = Math.max(order.on ? Math.min(order.amount, quota) : 0, auto);
    const limits = way === 'sell' ? { stock: Math.max(0, Math.floor(stock[good] - (order.keep ?? 0))) } : {
      ...(good === 'wheat'
        ? { granary: Math.floor((GRANARY_CAPACITY - city.foodStock) / RATIONS_PER_SACK) }
        : { warehouse: Math.floor(roomFor(stock, good, scenarioOf(city).shelves)) }),
      money: Math.floor(money / price)
    };
    const [limit, most] = Object.entries(limits).sort((a, b) => a[1] - b[1])[0];
    const amount = Math.max(0, Math.min(wanted, most));
    const value = calculateTradeValue(amount, price);
    money += way === 'sell' ? value : -value;
    if (good !== 'wheat') stock[good] += way === 'sell' ? -amount : amount;
    rows.push({ good, way, price, quota, on: order.on, auto: auto > 0, wanted, amount, value, limit: amount < wanted ? limit : null });
  }
  // The god of the sea (#151) and the great kiln (#150): a little more
  // for everything sold, each counted on the plain price.
  let [blessed, crafted] = [0, 0];
  for (const row of rows) {
    if (row.way !== 'sell') continue;
    const more = Math.round(row.value * blessingOf(city, 'sales'));
    const kiln = Math.round(row.value * (craftOf(city, 'price') - 1));
    row.value += more + kiln;
    blessed += more;
    crafted += kiln;
  }
  // The far merchant's word (#56): a fifth more for the good that brings most.
  const dearest = city.visitors.bonus ? rows.filter(({ way, value }) => way === 'sell' && value > 0)
    .sort((a, b) => b.value - a.value)[0] : null;
  const bonus = dearest ? Math.max(1, Math.round(dearest.value * BONUS)) : 0;
  if (dearest) dearest.value += bonus;
  const { imports, exports, tradeBalance } = calculateMonthlyTradeNet(rows.map((row) => ({
    id: row.good, direction: row.way === 'sell' ? 'export' : 'import',
    requestedAmount: row.wanted, quota: row.amount, unitPrice: row.price
  })));
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  return { rows, income: sum(exports) + bonus + blessed + crafted, spending: sum(imports), net: tradeBalance + bonus + blessed + crafted, bonus };
}

// The number of the newest ship that has already left, from 0. With one
// ship that is its month. The count follows the leaving day as it is
// now, so a lighthouse finished just after a ship left does not make
// that ship pay twice, and one taken down does not skip a payment.
const monthLeft = (city) => Math.floor((dayOf(city) - shipDays(city).out) / cycleOf(city));

// Loads sold in the last twelve months, for cities that live by it (#58).
export const soldInYear = ({ harbour, gameDay }) => (harbour.sales ?? [])
  .reduce((sum, { day, amount }) => sum + (day > gameDay - YEAR ? amount : 0), 0);

// A city from before the ships owes nothing for the months behind it.
export function skipPastShips(city) {
  city.harbour.paidMonth = monthLeft(city);
}

// Call as time passes. Trades once when a ship has left; else null.
export function settleShip(city) {
  const month = monthLeft(city);
  if (month <= city.harbour.paidMonth) return null;
  const { rows, income, spending, net, bonus } = tradePlan(city);
  for (const { good, way, amount } of rows) {
    if (good === 'wheat') city.foodStock = Math.min(GRANARY_CAPACITY, city.foodStock + amount * RATIONS_PER_SACK);
    else city.stock[good] += way === 'sell' ? -amount : amount;
  }
  city.denarii += net;
  city.harbour.paidMonth = month;
  city.harbour.last = {
    amounts: Object.fromEntries(rows.map(({ good, amount }) => [good, amount])), income, spending, net
  };
  const amount = rows.reduce((sum, row) => sum + (row.way === 'sell' ? row.amount : 0), 0);
  if (city.record) city.record.sold += amount; // for a badge (#75)
  if (city.harbour.sales) {
    city.harbour.sales = [...city.harbour.sales.filter(({ day }) => day > city.gameDay - YEAR), { day: city.gameDay, amount }];
  }
  noteSales(city, city.harbour.last.amounts);
  if (bonus) city.visitors.bonus = false;
  return city.harbour.last;
}

// Goods on the quay, 1 to 3 for how many. The dock only passes them on:
// what is for sale waits for the ship and is loaded first, then what was
// bought comes ashore and is carted off soon after the ship has gone.
export function quayPiles(city) {
  const { phase, at } = shipAt(city);
  const level = (good, amount) => (amount > 0 ? Math.max(1, Math.ceil(amount / GOODS[good].quota * 3)) : 0);
  const piles = Object.fromEntries(Object.keys(GOODS).map((good) => [good, 0]));
  const wayShown = phase === 'in' || (phase === 'docked' && at < 0.5) ? 'sell'
    : phase === 'docked' || (phase === 'out' && at < 0.5) ? 'buy' : null;
  if (!wayShown) return piles;
  const plan = phase === 'out' ? null : tradePlan(city).rows;
  for (const [good, { way }] of Object.entries(GOODS)) {
    if (way !== wayShown) continue;
    piles[good] = level(good, plan ? plan.find((row) => row.good === good).amount : city.harbour.last?.amounts[good] ?? 0);
  }
  return piles;
}

// Does the ship carry anything right now? It comes full when the city
// buys, and leaves full when the city sold.
export function shipLoaded(city, { phase, at } = shipAt(city)) {
  if (phase === 'out') return (city.harbour.last?.income ?? 0) > 0;
  const { income, spending } = tradePlan(city);
  return phase === 'docked' && at >= 0.5 ? income > 0 : spending > 0;
}

// Is there something for this cart to carry on its next trip?
export function cartHasLoad(city, { good }) {
  if (good === 'wheat') return city.foodStock < GRANARY_CAPACITY;
  // Marble comes ashore once a ship has brought some, until the next one.
  if (good === 'marble') return (city.harbour.last?.amounts.marble ?? 0) > 0;
  return true;
}

const isOrder = (order, { quota, way }) => order && typeof order.on === 'boolean'
  && Number.isInteger(order.amount) && order.amount >= 0 && order.amount <= quota
  && (way !== 'sell' || (Number.isInteger(order.keep) && order.keep >= 0));

export const isHarbour = (harbour) => Boolean(harbour) && Number.isInteger(harbour.paidMonth)
  // Absent in saves from before #179: off, filled in by city-save.js.
  && (harbour.autoWheat === undefined || typeof harbour.autoWheat === 'boolean')
  && Object.entries(GOODS).every(([good, rules]) => isOrder(harbour.orders?.[good], rules))
  && (harbour.sales === undefined || (Array.isArray(harbour.sales)
    && harbour.sales.every((sale) => Number.isFinite(sale?.day) && Number.isFinite(sale.amount) && sale.amount >= 0)))
  && (harbour.last === null || (Number.isFinite(harbour.last?.net) && Boolean(harbour.last.amounts)));
