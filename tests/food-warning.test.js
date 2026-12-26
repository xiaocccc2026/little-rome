import test from 'node:test';
import assert from 'node:assert/strict';
import { FOOD_WARNING, foodWarning } from '../src/guidance.js';
import { createGameState, foodPerMonth } from '../src/game-state.js';
import { counted, translations } from '../src/i18n.js';
import { GOODS } from '../src/trade.js';

const hungry = (months) => {
  const city = createGameState('frontier');
  city.population = 2000;
  city.denarii = 5000;
  city.harbour.orders.wheat.on = false;
  const { produced, eaten } = foodPerMonth(city);
  city.foodStock = (eaten - produced) * months;
  return city;
};

test('the warning comes three months before the granary is empty, not later (#179)', () => {
  assert.equal(foodWarning(hungry(FOOD_WARNING + 0.1)), null);
  assert.deepEqual(foodWarning(hungry(2.5)), { key: 'foodLowBuy', months: 2, buy: GOODS.wheat.quota });
  assert.equal(foodWarning(hungry(0.5)).key, 'foodSoonBuy');
  assert.equal(foodWarning(hungry(0)).key, 'foodGoneBuy');
});

test('a city that grows enough hears nothing, whatever is in the granary', () => {
  const city = hungry(1);
  city.population = 0;
  assert.equal(foodWarning(city), null);
});

test('the ship helps once: full already, or no money for it, and the advisor is asked', () => {
  const full = hungry(1.5);
  Object.assign(full.harbour.orders.wheat, { on: true, amount: GOODS.wheat.quota });
  full.population = 5000;
  assert.equal(foodWarning(full).buy, 0);
  assert.match(foodWarning(full).key, /Ask$/);
  const poor = hungry(1.5);
  poor.denarii = 10;
  assert.equal(foodWarning(poor).key, 'foodLowNoMoney', 'no money for a full load: it says so (#179)');
});

test('every warning has its words, and one month is one month', () => {
  for (const locale of Object.keys(translations)) for (const state of ['Low', 'Soon', 'Gone']) for (const act of ['Buy', 'Ask', 'NoMoney']) assert.ok(translations[locale][`food${state}${act}`], `${locale} ${state}${act}`);
  assert.match(counted('en', translations.en.foodLowAsk.replace('{count}', 1)), /1 month /);
});
