import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGameState, settleCityMonth, immigrationOutlook } from '../src/game-state.js';
import { settleMonth } from '../src/economy.js';

const here = path.dirname(fileURLToPath(import.meta.url));

test('main.js imports the warehouse, economy (via game-state) and migration modules', () => {
  const main = readFileSync(path.join(here, '..', 'src', 'main.js'), 'utf8');
  assert.match(main, /from '\.\/warehouse-stock\.js'/);
  assert.match(main, /from '\.\/game-state\.js'/);
  assert.match(main, /from '\.\/migration\.js'/);
  const gameState = readFileSync(path.join(here, '..', 'src', 'game-state.js'), 'utf8');
  assert.match(gameState, /from '\.\/economy\.js'/);
  const index = readFileSync(path.join(here, '..', 'index.html'), 'utf8');
  assert.match(index, /<script type="module" src="src\/main\.js"><\/script>/);
  assert.doesNotMatch(index, /chooseImmigrantHome|advanceWarehouseStock|settleMonth/);
});

test('monthly settlement moves denarii by exactly what settleMonth computes', () => {
  const city = createGameState();
  const residences = [{ level: 1, population: 186 }];
  const expected = settleMonth({
    balance: city.denarii,
    deficitMonths: 0,
    taxRate: city.taxRatePercent,
    residences,
    maintenance: { roadCount: 70, publicBuildings: [{ monthlyMaintenance: 2 }, { monthlyMaintenance: 2 }] }
  });
  const before = city.denarii;
  const result = settleCityMonth(city, {
    residences,
    roadCount: 70,
    publicBuildings: [{ monthlyMaintenance: 2 }, { monthlyMaintenance: 2 }]
  });
  assert.equal(result.netIncome, expected.netIncome);
  assert.equal(city.denarii, Math.round(expected.balance));
  assert.notEqual(city.denarii, before);
});

test('food stock falls when the city outgrows its farms', () => {
  const city = createGameState();
  city.population = 5000;
  const before = city.foodStock;
  settleCityMonth(city, {});
  assert.ok(city.foodStock < before);
});

test('immigration outlook is positive for the starting city and stops with no vacant housing', () => {
  const city = createGameState();
  assert.ok(immigrationOutlook(city, { vacantHousing: 654, facilityJobs: 14 }).migration > 0);
  const full = createGameState();
  full.population = 840;
  full.foodStock = 0;
  assert.ok(immigrationOutlook(full, { vacantHousing: 0, facilityJobs: 14 }).migration <= 0);
});
