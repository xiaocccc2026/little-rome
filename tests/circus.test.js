// The great circus (#174): 8x4 east of the walls, three stages paid in
// money and marble, festival takings and guests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { artFor, footprint, halvesOf, siteArt } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { demolish, thingOn } from '../src/demolish.js';
import { answerCard, arrivalRate, festivalIncome, hasCircus } from '../src/events.js';
import { createGameState, settleCityMonth } from '../src/game-state.js';
import { adviceFor } from '../src/guidance.js';
import {
  advanceProject, completeProject, lacks, orderChoices, placeOrder, planAt, planOrder, waitsForMoney
} from '../src/orders.js';

const rich = (scenario) => {
  const city = Object.assign(createGameState(scenario), { denarii: 20000, population: 2000 });
  city.stock.marble = 60;
  city.foodStock = 99999;
  return city;
};
const buildCircus = (city) => {
  const { project } = placeOrder(city, planOrder(city, 'circus').plan);
  while (!advanceProject(project, 5, 10, city));
  return completeProject(city, project);
};

test('every start has room for 8x4 east of the walls, expansions or not', () => {
  for (const scenario of ['road', 'port', 'frontier']) {
    for (const expanded of [false, true]) {
      const city = rich(scenario);
      if (expanded) {
        city.built['district-north'] = 1;
        city.built['district-south'] = 1;
      }
      const choices = orderChoices(city, 'circus');
      assert.ok(choices.length >= 1, `${scenario} expanded=${expanded}`);
      for (const { tiles } of choices) {
        assert.equal(tiles.length, 32);
        assert.ok(tiles.every(([x, y]) => x >= 20 && y <= 12), 'east of the walls, north of the river');
      }
    }
  }
  // Pointing inside the walls or across the river is refused by name.
  assert.equal(planAt(rich(), 'circus', 24, 20).reason, 'east', 'not across the river');
  assert.ok(planAt(rich(), 'circus', 5, 5).reason, 'and not inside the walls');
});

test('it waits for 2,000 people, or for the ending to have been seen', () => {
  const city = rich();
  city.population = 1999;
  assert.deepEqual(lacks(city, 'circus'),
    { reason: 'needsPeople', cost: 1200, people: 2000, population: 1999 });
  city.endingDay = 900;
  assert.equal(lacks(city, 'circus'), null, 'the ending unlocks it');
  city.endingDay = null;
  city.population = 2000;
  city.stock.marble = 19;
  assert.equal(lacks(city, 'circus').reason, 'noMarble');
  city.stock.marble = 20;
  assert.equal(lacks(city, 'circus'), null, 'the first stage needs 20 marble, not all 60');
});

test('three stages of 1,200 and 20 marble; short of either it waits', () => {
  const city = rich();
  const { project } = placeOrder(city, planOrder(city, 'circus').plan);
  assert.equal(city.denarii, 20000 - 1200);
  assert.equal(city.stock.marble, 40, 'first stage marble paid');
  // Run the first stage out with the marble taken away: it stands still.
  city.stock.marble = 0;
  advanceProject(project, 5, 10000, city);
  assert.equal(project.paid, 1);
  assert.ok(project.progress > 33 && project.progress < 34);
  assert.ok(waitsForMoney(city, project), 'waiting for marble');
  // A save in the middle keeps the stage and the marble already paid.
  const again = restoreCity(serializeCity(city));
  const halfway = again.projects.find(({ kind }) => kind === 'circus');
  assert.deepEqual([halfway.paid, halfway.marble], [1, 20]);
  // Short of money instead: still waits, nothing breaks.
  again.stock.marble = 40;
  again.denarii = 0;
  advanceProject(halfway, 5, 10000, again);
  assert.equal(halfway.paid, 1);
  assert.ok(waitsForMoney(again, halfway));
  // Paid up, it finishes: 3,600 and 60 marble in all.
  again.denarii = 20000;
  while (!advanceProject(halfway, 5, 10, again));
  assert.equal(again.denarii, 20000 - 2400, 'two more stages of 1,200');
  assert.equal(again.stock.marble, 0, 'two more stages of 20 marble');
  const building = completeProject(again, halfway);
  assert.equal(building.monthlyMaintenance, 10);
  assert.equal(again.built.circus, 1);
  assert.equal(planOrder(again, 'circus').reason, 'oneCircus', 'one to a city');
  const before = again.denarii;
  const settled = settleCityMonth(again, { residences: [], roadCount: 0 });
  assert.ok(settled.maintenance >= 10);
  assert.equal(again.denarii, before - settled.maintenance);
});

test('the two halves stand and fall together', () => {
  const city = rich();
  const building = buildCircus(city);
  assert.deepEqual(halvesOf(artFor(building), building.x, building.y), [
    { art: 'circus-east', x: building.x, y: building.y },
    { art: 'circus-west', x: building.x - 4, y: building.y }
  ]);
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([8, 4], progress, 'circus')),
    [1, 2, 3].map((n) => `circus-site-${n}`));
  assert.deepEqual(halvesOf('circus-site-2', building.x, building.y).map(({ art }) => art),
    ['circus-site-2-east', 'circus-site-2-west']);
  assert.equal(artFor(building, { festival: true }), 'circus-festival');
  assert.deepEqual(halvesOf('circus-festival', building.x, building.y).map(({ art }) => art),
    ['circus-festival-east', 'circus-festival-west']);
  // Both halves are the one building to a finger, and go down together.
  const west = thingOn(city, building.x - 7, building.y - 3);
  const east = thingOn(city, building.x, building.y);
  assert.equal(west.item, building);
  assert.equal(east.item, building);
  const tiles = footprint(artFor(building), building.x, building.y);
  assert.equal(tiles.length, 32);
  const plan = demolish(city, [east]);
  assert.equal(plan.refund, 1800, 'half of 3,600 back');
  assert.ok(!city.buildings.some(({ kind }) => kind === 'circus'));
  assert.equal(city.built.circus, 0);
  city.stock.marble = 20;
  city.population = 2000; // demolish recounts from the houses; this city is a fixture
  assert.ok(planOrder(city, 'circus').plan, 'and it can be built once more');
});

test('a half-built circus gives back half the money and all the marble paid', () => {
  const city = rich();
  const { project } = placeOrder(city, planOrder(city, 'circus').plan);
  advanceProject(project, 5, 10000, city);
  advanceProject(project, 5, 1, city); // second stage paid too
  assert.equal(project.paid, 2);
  const plan = demolish(city, [thingOn(city, project.x, project.y)]);
  assert.equal(plan.refund, 1200, 'half of two stages');
  assert.equal(plan.marble, 40);
  assert.equal(city.stock.marble, 60);
});

test('festivals bring takings and more newcomers once it stands', () => {
  const city = rich();
  city.events.card = { type: 'festival', id: 'ludi_romani', until: city.gameDay + 11 };
  const plain = answerCard(city, 'big');
  assert.equal(plain.income, 0, 'no circus, no takings');
  buildCircus(city);
  assert.ok(hasCircus(city));
  assert.equal(festivalIncome(city, 'big'), 240);
  assert.equal(festivalIncome(city, 'small'), 80);
  city.events.card = { type: 'festival', id: 'saturnalia', until: city.gameDay + 11 };
  const before = city.denarii;
  const answered = answerCard(city, 'small');
  assert.equal(answered.income, 80);
  assert.equal(city.denarii, before - answered.cost + 80);
  // While the festival is talked about, newcomers come a quarter faster.
  const talked = rich();
  buildCircus(talked);
  talked.events.festival = { id: 'ludi_romani', size: 'big', from: talked.gameDay, until: talked.gameDay + 5 };
  const bare = rich();
  bare.events.festival = { ...talked.events.festival };
  assert.ok(Math.abs(arrivalRate(talked) / arrivalRate(bare) - 1.25) < 1e-9);
});

test('a save from before it opens without one', () => {
  const old = serializeCity(rich());
  delete old.built.circus;
  assert.equal(restoreCity(old).built.circus, 0);
});

test('the advisor suggests it to a big rich city, and buys marble for it', () => {
  const city = rich();
  city.built.arch = 1;
  city.built.lighthouse = 1;
  const advice = adviceFor(city);
  assert.equal(advice.key, 'circus');
  assert.equal(advice.order, 'circus');
  assert.ok(planOrder(city, 'circus', advice.turn).plan, 'the suggested spot can be built');
  city.stock.marble = 0;
  const buying = adviceFor(city);
  assert.equal(buying.key, 'buyMarbleCircus');
  assert.deepEqual(buying.trade, { good: 'marble', amount: 10 });
  assert.equal(buying.params.left, 20);
  city.population = 1999;
  assert.notEqual(adviceFor(city).order, 'circus');
});
