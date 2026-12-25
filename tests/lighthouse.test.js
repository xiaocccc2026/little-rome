import test from 'node:test';
import assert from 'node:assert/strict';
import { siteArt } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { SECONDS_PER_DAY, createGameState, settleCityMonth } from '../src/game-state.js';
import { adviceFor } from '../src/guidance.js';
import { settleShip, shipAt, shipDays, shipsAt } from '../src/harbour.js';
import { advanceProject, completeProject, lacks, nearRiver, orderChoices, placeOrder, planOrder } from '../src/orders.js';

const rich = () => {
  const city = Object.assign(createGameState(), { denarii: 5000, population: 1200 });
  city.stock.marble = 40;
  return city;
};
const onDay = (city, day) => {
  city.elapsedGameSeconds = day * SECONDS_PER_DAY;
  city.gameDay = Math.floor(day) + 1;
  return city;
};
const withLighthouse = (city) => {
  city.buildings.push({ kind: 'lighthouse', x: 0, y: 0, access: [0, 1], jobs: 0, monthlyMaintenance: 6 });
  city.built.lighthouse = 1;
  return city;
};

test('the lighthouse stands by the river, is paid in three parts, and a city has one', () => {
  const city = rich();
  for (const { tiles } of orderChoices(city, 'lighthouse')) assert.ok(tiles.some(nearRiver));
  const { project } = placeOrder(city, planOrder(city, 'lighthouse').plan);
  assert.equal(city.denarii, 4700);
  assert.equal(city.stock.marble, 10, 'thirty marble, paid with the first part');
  advanceProject(project, 3, 100, city);
  const again = restoreCity(serializeCity(city));
  const halfway = again.projects.find(({ kind }) => kind === 'lighthouse');
  assert.equal(halfway.paid, project.paid, 'a site survives saving');
  while (!advanceProject(halfway, 3, 10, again));
  assert.equal(again.denarii, 5000 - 900, 'three parts of 300');
  const upkeepBefore = settleCityMonth(restoreCity(serializeCity(again)), { residences: [], roadCount: 0 }).maintenance;
  const building = completeProject(again, halfway);
  assert.equal(building.monthlyMaintenance, 6);
  const saved = restoreCity(serializeCity(again));
  assert.ok(saved.buildings.some(({ kind }) => kind === 'lighthouse'));
  assert.equal(planOrder(saved, 'lighthouse').reason, 'oneLighthouse');
  // The month charges the upkeep, and nothing else here.
  const before = saved.denarii;
  const settled = settleCityMonth(saved, { residences: [], roadCount: 0 });
  assert.equal(settled.maintenance, upkeepBefore + 6);
  assert.equal(saved.denarii, before - settled.maintenance);
});

test('it waits for 1,200 people and thirty marble', () => {
  const city = rich();
  city.population = 1199;
  assert.deepEqual(lacks(city, 'lighthouse'), { reason: 'needsPeople', cost: 300, people: 1200, population: 1199 });
  assert.equal(planOrder(city, 'lighthouse').reason, 'needsPeople');
  city.population = 1200;
  city.stock.marble = 29;
  assert.equal(lacks(city, 'lighthouse').reason, 'noMarble');
  city.stock.marble = 30;
  assert.equal(lacks(city, 'lighthouse'), null);
  assert.ok(planOrder(city, 'lighthouse').plan, 'and a spot by the river');
});

test('a save from before it opens without one', () => {
  const old = serializeCity(rich());
  delete old.built.lighthouse;
  assert.equal(restoreCity(old).built.lighthouse, 0);
});

test('a lighthouse from the draft gets its upkeep when the save opens', () => {
  const city = withLighthouse(rich());
  delete city.buildings.at(-1).monthlyMaintenance;
  const opened = restoreCity(serializeCity(city));
  assert.equal(opened.buildings.find(({ kind }) => kind === 'lighthouse').monthlyMaintenance, 6);
});

test('its site has three pictures', () => {
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([2, 2], progress, 'lighthouse')), [1, 2, 3].map((n) => `lighthouse-site-${n}`));
});

test('the ship comes a day earlier and leaves a day later', () => {
  const plain = createGameState();
  assert.deepEqual(shipDays(plain), { in: 4, docked: 12, out: 20, away: 28 });
  assert.equal(shipAt(onDay(plain, 11)).phase, 'in');
  assert.equal(shipAt(onDay(plain, 12)).phase, 'docked');
  assert.equal(shipAt(onDay(plain, 20)).phase, 'out');

  const city = withLighthouse(createGameState());
  assert.deepEqual(shipDays(city), { in: 3, docked: 11, out: 21, away: 29 });
  assert.equal(shipAt(onDay(city, 10)).phase, 'in');
  assert.equal(shipAt(onDay(city, 11)).phase, 'docked');
  assert.equal(shipAt(onDay(city, 20)).phase, 'docked', 'still here on the old leaving day');
  assert.equal(shipAt(onDay(city, 21)).phase, 'out');
  assert.equal(settleShip(onDay(city, 20)), null, 'nothing moves before it leaves');
  assert.ok(settleShip(onDay(city, 21)));
  assert.equal(settleShip(onDay(city, 21)), null, 'and only once');
  assert.equal(settleShip(onDay(city, 50)), null);
  assert.ok(settleShip(onDay(city, 51)), 'the next month, a day late again');
});

test('finishing it just after a ship left does not pay that ship twice', () => {
  const city = createGameState();
  assert.ok(settleShip(onDay(city, 20)));
  withLighthouse(city);
  assert.equal(settleShip(onDay(city, 21)), null);
  assert.ok(settleShip(onDay(city, 51)));
  // Taken down while a ship is docked, the ship still pays once.
  city.buildings = city.buildings.filter(({ kind }) => kind !== 'lighthouse');
  assert.equal(settleShip(onDay(city, 79.5)), null);
  assert.ok(settleShip(onDay(city, 80)), 'the next one leaves on the old day');
  assert.equal(settleShip(onDay(city, 81)), null);
});

test('both ships of the river port keep the longer stay', () => {
  const city = withLighthouse(createGameState('port'));
  assert.deepEqual(shipsAt(onDay(city, 11)).map(({ phase }) => phase), ['docked', 'away']);
  assert.deepEqual(shipsAt(onDay(city, 26)).map(({ phase }) => phase), ['out', 'docked']);
  assert.ok(settleShip(onDay(city, 21)));
  assert.equal(settleShip(onDay(city, 35)), null, 'the second ship leaves on day 36 now');
  assert.ok(settleShip(onDay(city, 36)));
});

test('the advisor suggests it to a big rich city, after the arch', () => {
  const city = rich();
  city.denarii = 5000;
  city.foodStock = 99999; // a fed city, so food does not speak first
  assert.notEqual(adviceFor(city).order, 'lighthouse', 'its marble is the arch\u2019s first');
  city.built.arch = 1;
  const advice = adviceFor(city);
  assert.equal(advice.key, 'lighthouse');
  assert.equal(advice.order, 'lighthouse');
  assert.ok(planOrder(city, 'lighthouse', advice.turn).plan, 'the suggested spot can be built');
  city.population = 1199;
  assert.notEqual(adviceFor(city).order, 'lighthouse');
  // Without the marble, the advisor starts buying it from the ship.
  city.population = 1200;
  city.stock.marble = 0;
  const buying = adviceFor(city);
  assert.equal(buying.key, 'buyMarbleLighthouse');
  assert.deepEqual(buying.trade, { good: 'marble', amount: 10 });
  assert.equal(buying.params.left, 30);
});
