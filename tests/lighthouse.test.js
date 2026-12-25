import test from 'node:test';
import assert from 'node:assert/strict';
import { siteArt } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { advanceProject, completeProject, ORDER_SPECS, nearRiver, orderChoices, placeOrder, planOrder } from '../src/orders.js';

import { createGameState } from '../src/game-state.js';

const rich = () => Object.assign(createGameState(), { denarii: 5000 });

test('the lighthouse stands by the river, is paid in three parts, and a city has one', () => {
  const city = rich();
  for (const { tiles } of orderChoices(city, 'lighthouse')) assert.ok(tiles.some(nearRiver));
  const { project } = placeOrder(city, planOrder(city, 'lighthouse').plan);
  assert.equal(city.denarii, 4700);
  advanceProject(project, 3, 100, city);
  const again = restoreCity(serializeCity(city));
  const halfway = again.projects.find(({ kind }) => kind === 'lighthouse');
  assert.equal(halfway.paid, project.paid, 'a site survives saving');
  while (!advanceProject(halfway, 3, 10, again));
  assert.equal(again.denarii, 5000 - 3 * ORDER_SPECS.lighthouse.cost);
  completeProject(again, halfway);
  const saved = restoreCity(serializeCity(again));
  assert.ok(saved.buildings.some(({ kind }) => kind === 'lighthouse'));
  assert.equal(planOrder(saved, 'lighthouse').reason, 'oneLighthouse');
});

test('a save from before it opens without one', () => {
  const old = serializeCity(rich());
  delete old.built.lighthouse;
  assert.equal(restoreCity(old).built.lighthouse, 0);
});

test('its site has three pictures', () => {
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([2, 2], progress, 'lighthouse')), [1, 2, 3].map((n) => `lighthouse-site-${n}`));
});
