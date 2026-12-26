import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, advanceTutorial, currentStep, newTutorial, openingTutorial, skipTutorial } from '../src/tutorial.js';
import { startChronicle, writeIssue } from '../src/chronicle.js';
import { createGameState } from '../src/game-state.js';
import { completeProject, placeOrder, planOrder } from '../src/orders.js';
import { parseSettings } from '../src/settings.js';

const build = (city, kind) => {
  const { project } = placeOrder(city, planOrder(city, kind).plan);
  assert.ok(project, kind);
  completeProject(city, project);
};

test('each step waits for the thing itself, in order', () => {
  const city = createGameState();
  startChronicle(city, 1);
  let tutorial = newTutorial(city);
  const step = (happened = {}) => {
    tutorial = advanceTutorial(tutorial, city, happened);
    return currentStep(tutorial);
  };
  assert.equal(step(), 'house');
  const { project } = placeOrder(city, planOrder(city, 'housing').plan);
  assert.equal(step(), 'house', 'an order is not a house yet');
  completeProject(city, project);
  assert.equal(step(), 'well');
  build(city, 'well');
  assert.equal(step(), 'road');
  build(city, 'road');
  assert.equal(step(), 'ship');
  city.harbour.last = { amounts: { pottery: 20 }, income: 40, spending: 0, net: 40 };
  assert.equal(step(), 'choice');
  build(city, 'bathhouse'); // either one is right
  assert.equal(step(), 'petition');
  city.petitions.asked = ['tax'];
  assert.equal(step(), 'festival');
  city.events.card = { type: 'festival', id: 'ludi_romani', until: 226 };
  assert.equal(step(), 'night');
  assert.equal(step(), 'night', 'the night has not fallen yet');
  assert.equal(step({ night: true }), 'paper');
  assert.equal(step(), 'paper', 'an old issue does not count');
  city.gameDay = 31;
  writeIssue(city);
  assert.equal(step(), null);
  assert.equal(tutorial.status, 'done');
  assert.deepEqual(tutorial.done, STEPS);
});

test('something done early counts when its turn comes', () => {
  const city = createGameState();
  let tutorial = newTutorial(city);
  city.built.well = 1;
  city.built.road = 1;
  tutorial = advanceTutorial(tutorial, city, {});
  assert.deepEqual(tutorial.done, [], 'the house still comes first');
  assert.equal(currentStep(tutorial), 'house');
  city.built.housing = 1;
  tutorial = advanceTutorial(tutorial, city, {});
  assert.deepEqual(tutorial.done, ['house', 'well', 'road']);
  assert.equal(currentStep(tutorial), 'ship');
  assert.equal(advanceTutorial(tutorial, city, {}), tutorial, 'nothing new, nothing to keep');
});

test('it goes on after a reload, and stops for good when skipped', () => {
  const city = createGameState();
  city.built.housing = 1;
  const half = advanceTutorial(newTutorial(city), city, {});
  const { tutorial: kept } = parseSettings(JSON.stringify({ tutorial: half }));
  assert.equal(currentStep(openingTutorial({ kept, isNew: false, city })), 'well');
  const skipped = skipTutorial(half);
  assert.equal(currentStep(openingTutorial({ kept: skipped, isNew: true, city })), null);
  assert.equal(advanceTutorial(skipped, city, { night: true }), skipped);
});

test('it is for a first city, not for someone who has one', () => {
  const city = createGameState();
  assert.equal(currentStep(openingTutorial({ kept: null, isNew: true, city })), 'house');
  assert.equal(currentStep(openingTutorial({ kept: null, isNew: false, city })), null);
});
