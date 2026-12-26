// Three towns down the road (#106). The city pays once to open the way to
// one of them; from then on its carts come every month and trade, beside the
// merchant ship, until the player stops them. Pure rules; the words and
// buttons are on the trade sheet (src/trade-sheet.js).
import { PAVED, ROUTES } from './balance.js';
import { craftOf } from './guild.js';
import { GRANARY_CAPACITY } from './game-state.js';
import { RATIONS_PER_SACK } from './harbour.js';
import { scenarioOf } from './scenarios.js';
import { GOODS } from './trade.js';
import { noteSales } from './visitors.js';
import { roomFor } from './warehouse-stock.js';

export { ROUTES };
export const ROUTE_IDS = Object.keys(ROUTES);
const MONTH = 30;
const CARTS_DAY = 26; // of the month: after the ship, before the month is settled

export const startingRoutes = () => ({ towns: Object.fromEntries(ROUTE_IDS.map((id) => [id, { open: false, on: false, paved: false }])), month: -1, last: null });

const monthOf = (city) => Math.floor((city.gameDay - CARTS_DAY) / MONTH);
// A city from before the neighbours owes nothing for the months behind it.
export function routesFromNow(city) {
  city.routes = { ...startingRoutes(), month: monthOf(city) };
}

// The most the carts of this town carry in a month.
export const quotaOf = (city, id) => Math.floor(ROUTES[id].quota * (city.routes.towns[id].paved ? PAVED.carts : 1));

// The next thing to pay for on this way: opening it, then paving it. { cost }
// and what is `left` to save for it.
export function routeCost(city, id) {
  const cost = ROUTES[id].cost * (city.routes.towns[id].open ? PAVED.cost : 1);
  return { cost, left: Math.max(0, cost - city.denarii) };
}
// Pays and opens; says whether it did. Opened ways trade from the next carts on.
export function openRoute(city, id) {
  const town = city.routes.towns[id];
  if (town.open || routeCost(city, id).left > 0) return false;
  city.denarii -= ROUTES[id].cost;
  Object.assign(town, { open: true, on: true });
  return true;
}
// Paves an open way, once.
export function paveRoute(city, id) {
  const town = city.routes.towns[id];
  const { cost, left } = routeCost(city, id);
  if (!town.open || town.paved || left > 0) return false;
  city.denarii -= cost;
  town.paved = true;
  return true;
}
export function toggleRoute(city, id) {
  const town = city.routes.towns[id];
  if (town.open) town.on = !town.on;
}

// What the carts would do now, town by town. What they sell brings the money
// for what they buy, so the buyers go first.
export function routePlan(city) {
  let money = Math.max(0, city.denarii);
  const stock = { ...city.stock };
  const plan = ROUTE_IDS.map((id) => ({ id, ...ROUTES[id], ...city.routes.towns[id], quota: quotaOf(city, id) }))
    .sort((a, b) => (GOODS[b.good].way === 'sell') - (GOODS[a.good].way === 'sell'));
  return plan.map(({ id, good, price, quota, open, on }) => {
    const { way } = GOODS[good];
    const room = way === 'sell' ? Math.floor(stock[good] - (city.harbour.orders[good].keep ?? 0))
      : Math.min(Math.floor(money / price), good === 'wheat'
        ? Math.floor((GRANARY_CAPACITY - city.foodStock) / RATIONS_PER_SACK) : Math.floor(roomFor(stock, good, scenarioOf(city).shelves)));
    const amount = open && on ? Math.max(0, Math.min(quota, room)) : 0;
    // The great kiln (#150) is worth the same to the carts as to the ship.
    const value = way === 'sell' ? Math.round(amount * price * craftOf(city, 'price')) : -amount * price;
    money += value;
    if (good !== 'wheat') stock[good] += way === 'sell' ? -amount : amount;
    return { id, good, way, price, quota, open, on, amount, value };
  });
}

// Call as time passes. Trades once a month; null when nothing changed hands.
export function settleRoutes(city) {
  const month = monthOf(city);
  if (month <= city.routes.month) return null;
  city.routes.month = month;
  const rows = routePlan(city).filter(({ amount }) => amount > 0);
  if (!rows.length) return null;
  for (const { good, way, amount, value } of rows) {
    if (good === 'wheat') city.foodStock = Math.min(GRANARY_CAPACITY, city.foodStock + amount * RATIONS_PER_SACK);
    else city.stock[good] += way === 'sell' ? -amount : amount;
    city.denarii += value;
  }
  // Goods are goods, whoever carries them: badges, visitors and the port's last goal count them.
  const sold = rows.filter(({ way }) => way === 'sell');
  const count = sold.reduce((sum, { amount }) => sum + amount, 0);
  if (count) {
    city.record.sold += count;
    city.harbour.sales?.push({ day: city.gameDay, amount: count });
    noteSales(city, Object.fromEntries(sold.map(({ good, amount }) => [good, amount])));
  }
  const net = rows.reduce((sum, { value }) => sum + value, 0);
  city.routes.last = { net };
  return city.routes.last;
}

// Rations a month the carts bring.
export const foodByRoad = (city) => ROUTE_IDS.reduce((sum, id) => {
  const { open, on } = city.routes.towns[id];
  return sum + (ROUTES[id].good === 'wheat' && open && on ? quotaOf(city, id) * RATIONS_PER_SACK : 0);
}, 0);

export const isRoutes = (routes) => Boolean(routes) && Number.isInteger(routes.month)
  && ROUTE_IDS.every((id) => typeof routes.towns?.[id]?.open === 'boolean' && typeof routes.towns[id].on === 'boolean'
    && typeof routes.towns[id].paved === 'boolean')
  && (routes.last === null || Number.isFinite(routes.last?.net));
