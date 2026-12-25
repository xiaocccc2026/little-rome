import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, advanceTutorial, currentStep, newTutorial, openingTutorial, skipTutorial } from '../src/tutorial.js';
import { createGameState } from '../src/game-state.js';
import { completeProject, placeOrder, planOrder } from '../src/orders.js';
import { parseSettings } from '../src/settings.js';

const build = (city) => {
  const { project } = placeOrder(city, planOrder(city, 'housing').plan);
  assert.ok(project);
  return project;
};

test('each step waits for the thing itself', () => {
  const city = createGameState();
  let tutorial = newTutorial(city);
  const step = (happened = {}) => {
    tutorial = advanceTutorial(tutorial, city, happened);
    return currentStep(tutorial);
  };
  assert.equal(step(), 'advisor');
  assert.equal(step({ advisor: true }), 'house');
  const project = build(city);
  assert.equal(step(), 'house', 'an order is not a house yet');
  completeProject(city, project);
  assert.equal(step(), 'spot');
  assert.equal(step({ spot: true }), 'look');
  assert.equal(step({ look: true }), 'speed');
  city.paused = true;
  assert.equal(step(), 'speed', 'pausing is not a speed');
  city.speedScale = 3;
  assert.equal(step(), null);
  assert.equal(tutorial.status, 'done');
  assert.deepEqual(tutorial.done, STEPS);
});

test('something done early counts and stays done', () => {
  const city = createGameState();
  let tutorial = newTutorial(city);
  city.speedScale = 5;
  tutorial = advanceTutorial(tutorial, city, {});
  city.speedScale = 1;
  tutorial = advanceTutorial(tutorial, city, {});
  assert.deepEqual(tutorial.done, ['speed']);
  assert.equal(currentStep(tutorial), 'advisor');
  assert.equal(advanceTutorial(tutorial, city, {}), tutorial, 'nothing new, nothing to keep');
});

test('it goes on after a reload, and stops for good when skipped', () => {
  const city = createGameState();
  const half = advanceTutorial(newTutorial(city), city, { advisor: true });
  const { tutorial: kept } = parseSettings(JSON.stringify({ tutorial: half }));
  assert.equal(currentStep(openingTutorial({ kept, isNew: false, city })), 'house');
  const skipped = skipTutorial(half);
  assert.equal(currentStep(openingTutorial({ kept: skipped, isNew: true, city })), null);
  assert.equal(advanceTutorial(skipped, city, { spot: true }), skipped);
});

test('it is for a first city, not for someone who has one', () => {
  const city = createGameState();
  assert.equal(currentStep(openingTutorial({ kept: null, isNew: true, city })), 'advisor');
  assert.equal(currentStep(openingTutorial({ kept: null, isNew: false, city })), null);
});
