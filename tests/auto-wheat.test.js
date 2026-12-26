import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { decodeCity, encodeCity } from '../src/city-code.js';
import { arrivalRate, clockSpeed } from '../src/events.js';
import { arrivalFoodFactor, foodOutlook, wheatSacksAffordable } from '../src/food-supply.js';
import { createGameState, foodPerMonth, populationOf } from '../src/game-state.js';
import { foodWarning } from '../src/guidance.js';
import { tradePlan } from '../src/harbour.js';
import { translations } from '../src/i18n.js';
import { GOODS } from '../src/trade.js';
import { playCity } from './play-city.mjs';

const wheatRow = (city) => tradePlan(city).rows.find(({ good }) => good === 'wheat');

// A city eating more than it grows: 800 people, one wheat farm.
const hungryCity = () => {
  const city = createGameState();
  for (const home of city.residences) home.residents = Math.min(home.capacity, 20);
  city.population = populationOf(city);
  city.denarii = 30000;
  city.foodStock = 900;
  return city;
};

test('a foreseen drought is counted in the months left, before it bites (#179)', () => {
  const city = hungryCity();
  city.population = 640; // eats 320, grows 160: shortfall 160 a month
  city.foodStock = 550; // 3.4 months at the usual rate: no warning yet
  city.gameDay = 506; // year two, the signs are there (yearDay 145)
  assert.equal(foodWarning(city), null);
  assert.ok(Math.abs(foodOutlook(city).months - 550 / 160) < 1e-9);
  city.stories.harvest.kind = 'dry';
  // Two usual settlements, then the drought settlements at 0.3: the
  // granary empties in about 2.85 months, not the usual 3.44.
  assert.ok(Math.abs(foodOutlook(city).months - (2 + 230 / 272)) < 1e-9);
  const warning = foodWarning(city);
  assert.ok(warning, 'the warning comes earlier once the drought is foreseen');
  assert.equal(warning.months, 2);
  // In the window itself the dry settlements come first.
  city.gameDay = 541;
  assert.ok(Math.abs(foodOutlook(city).months - (2 + 6 / 160)) < 1e-9);
  // A good harvest counts too, and only while it is coming.
  city.gameDay = 506;
  city.stories.harvest.kind = 'good';
  assert.ok(foodOutlook(city).months > 550 / 160);
  city.stories.harvest.kind = null;
  assert.ok(Math.abs(foodOutlook(city).months - 550 / 160) < 1e-9);
});

test('under a month of food, time slows to 1x and never speeds the player up (#179)', () => {
  const city = hungryCity(); // shortfall 240 a month
  city.foodStock = 100; // under a month left
  for (const [chosen, runs] of [[5, 1], [3, 1], [2, 1], [1, 1], [0.5, 0.5], [0.25, 0.25]]) {
    city.speedScale = chosen;
    assert.equal(clockSpeed(city), runs, `chosen ${chosen}x`);
  }
  city.foodStock = 0; // empty and still short: still slow
  city.speedScale = 5;
  assert.equal(clockSpeed(city), 1);
  city.foodStock = 1000; // over four months: the chosen speed stands
  assert.equal(clockSpeed(city), 5);
  city.population = 0; // empty but growing more than it eats: no slowdown
  city.foodStock = 0;
  assert.equal(clockSpeed(city), 5);
});

test('newcomers slow in proportion to the shortfall, and not at all without one (#179)', () => {
  const fed = createGameState(); // grows 160, eats 93
  assert.equal(arrivalFoodFactor(fed), 1);
  const city = hungryCity(); // grows 160 of the 400 it eats
  assert.ok(Math.abs(arrivalFoodFactor(city) - 0.4) < 1e-9);
  const before = arrivalRate(city);
  city.buildings = city.buildings.filter(({ kind }) => kind !== 'wheat-farm');
  assert.equal(arrivalFoodFactor(city), 0.25, 'a trickle, never a full stop');
  assert.ok(arrivalRate(city) < before);
  // The ship already covering the gap counts as buying: no slowdown.
  const saved = hungryCity();
  saved.harbour.autoWheat = true;
  saved.foodStock = 100; // low enough for the automatic wheat to buy
  assert.equal(arrivalFoodFactor(saved), 1);
  saved.foodStock = 2000; // committed to buy, though not buying yet
  assert.equal(arrivalFoodFactor(saved), 1);
});

test('the automatic wheat buys a full load only when food runs low, and tops up a manual order (#179)', () => {
  const city = hungryCity();
  assert.equal(city.harbour.autoWheat, false, 'off by default');
  city.foodStock = 100;
  assert.equal(wheatRow(city).wanted, 0, 'off: nothing is bought by itself');
  city.harbour.autoWheat = true;
  assert.deepEqual(
    (({ wanted, amount, auto }) => ({ wanted, amount, auto }))(wheatRow(city)),
    { wanted: GOODS.wheat.quota, amount: GOODS.wheat.quota, auto: true }
  );
  city.foodStock = 2000; // over three months left: it leaves the ship alone
  assert.equal(wheatRow(city).wanted, 0);
  // A manual order is topped up, never reduced.
  city.foodStock = 100;
  Object.assign(city.harbour.orders.wheat, { on: true, amount: 10 });
  assert.equal(wheatRow(city).wanted, GOODS.wheat.quota);
  city.foodStock = 2000;
  assert.equal(wheatRow(city).wanted, 10, 'plenty of food: just the manual order');
  // Money and granary room cap it, as they cap a manual order.
  city.foodStock = 100;
  city.denarii = 10;
  city.stock.pottery = 0;
  assert.deepEqual([wheatRow(city).amount, wheatRow(city).limit], [2, 'money']);
  city.denarii = 30000;
  city.population = 5000;
  city.foodStock = 2345;
  assert.deepEqual([wheatRow(city).amount, wheatRow(city).limit], [5, 'granary']);
  // While it is buying, the warning does not offer the same load again.
  const warned = hungryCity();
  warned.harbour.autoWheat = true;
  warned.population = 2000; // even a full load leaves under three months
  warned.foodStock = 100;
  assert.equal(foodWarning(warned).buy, 0);
  assert.match(foodWarning(warned).key, /Ask$/);
});

test('a broke city is warned just as early with the automatic wheat on (#179)', () => {
  const broke = hungryCity(); // eats 400, grows 160
  broke.denarii = 0;
  for (const good of Object.keys(broke.stock)) broke.stock[good] = 0;
  broke.foodStock = 600; // two and a half months: the warning is due
  const off = foodWarning(broke);
  assert.ok(off && off.months === 2);
  broke.harbour.autoWheat = true;
  const on = foodWarning(broke);
  assert.ok(on, 'the switch does not hide the warning when there is no money');
  assert.equal(on.months, off.months);
  assert.match(on.key, /NoMoney$/, 'and it says the money is the problem');
  assert.equal(foodOutlook(broke).auto, 0);
  assert.equal(foodOutlook(broke).committedShortfall, foodOutlook(broke).baseShortfall);
  // Under a month, time slows down too, switch or no switch.
  broke.foodStock = 100;
  broke.speedScale = 5;
  assert.equal(clockSpeed(broke), 1);
  // Goods the same ship takes away can pay for the wheat.
  broke.stock.pottery = 35; // 25 sold over the 10 kept
  assert.equal(wheatSacksAffordable(broke), Math.floor(25 * GOODS.pottery.price / GOODS.wheat.price));
  assert.ok(foodOutlook(broke).auto > 0);
  // Granary room caps it as well: five sacks of room, five sacks counted.
  const full = hungryCity();
  full.harbour.autoWheat = true;
  full.population = 5000;
  full.foodStock = 2345;
  assert.equal(foodOutlook(full).autoSacks, 5);
  assert.equal(foodOutlook(full).auto, 50);
});

test('old saves have it off, new saves remember it, city codes carry it (#179)', async () => {
  const old = serializeCity(createGameState());
  delete old.harbour.autoWheat;
  assert.equal(restoreCity(old).harbour.autoWheat, false);
  const city = createGameState();
  city.harbour.autoWheat = true;
  assert.equal(restoreCity(serializeCity(city)).harbour.autoWheat, true);
  assert.equal((await decodeCity(await encodeCity(city))).harbour.autoWheat, true);
  const broken = serializeCity(city);
  broken.harbour.autoWheat = 'yes';
  assert.throws(() => restoreCity(broken), /harbour/);
});

test('left alone with the automatic wheat on, a hungry city never runs out (#179)', () => {
  // Eats 400 a month, grows 160, treasury rich: the city from the ticket.
  // The ship can bring 400 a month, more than the 240 shortfall; a
  // shortfall beyond a full load a month would still empty the granary.
  const run = (autoWheat) => {
    const city = hungryCity();
    city.harbour.autoWheat = autoWheat;
    let hungryDays = 0;
    let first = null;
    const { city: after } = playCity({
      city, years: 4, every: 1e9, // nobody gives an order
      onDay: (now, day) => {
        if (now.foodStock <= 0) { hungryDays += 1; first ??= day; }
      }
    });
    return { hungryDays, first, after };
  };
  const on = run(true);
  assert.equal(on.hungryDays, 0, `ran out on day ${on.first}`);
  assert.ok(on.after.foodStock > 0 && on.after.population > 800);
  const off = run(false);
  assert.ok(off.hungryDays > 0, 'the same city without it does run out');
});

test('the new words exist in all three languages (#179)', () => {
  for (const locale of Object.keys(translations)) {
    assert.ok(translations[locale].tradeAutoWheat, locale);
    assert.ok(translations[locale].foodSlow, locale);
    assert.ok(translations[locale].foodLowNoMoney, locale);
    assert.ok(translations[locale].advice_villaFountain, locale);
  }
  const { produced, eaten } = foodPerMonth(hungryCity());
  assert.ok(eaten > produced, 'the test city really is short');
  assert.ok(foodOutlook(hungryCity()).shortfall > 0);
});
