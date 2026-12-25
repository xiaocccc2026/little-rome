import test from 'node:test';
import assert from 'node:assert/strict';
import { RECENT_LIMIT, canRepeat, noteBuilt, recentIsGoal, recentRow, togglePin } from '../src/recent.js';
import { ORDER_SPECS } from '../src/orders.js';
import { parseSettings } from '../src/settings.js';

const build = (...kinds) => kinds.reduce((recent, kind) => noteBuilt(recent, kind, ORDER_SPECS), []);

test('the fifth kind pushes the oldest one out', () => {
  assert.equal(RECENT_LIMIT, 4);
  assert.deepEqual(build('housing', 'farm', 'well', 'school', 'clinic'), ['clinic', 'school', 'well', 'farm']);
});

test('building a kind again moves it to the front, once', () => {
  assert.deepEqual(build('housing', 'farm', 'housing'), ['housing', 'farm']);
});

test('what a city has only once never gets a place', () => {
  for (const kind of ['arch', 'statue', 'arena', 'theater', 'city-wall', 'nothing', 'toString', undefined]) {
    assert.equal(canRepeat(kind, ORDER_SPECS), false, String(kind));
  }
  assert.deepEqual(build('road', 'arch', 'city-wall'), ['road']);
});

test('before anything is built the row holds what the goal asks for', () => {
  assert.deepEqual(recentRow([], 'farm', ORDER_SPECS), ['farm']);
  assert.deepEqual(recentRow([], 'arch', ORDER_SPECS), []);
  assert.deepEqual(recentRow([], undefined, ORDER_SPECS), []);
  assert.deepEqual(recentRow(['well'], 'farm', ORDER_SPECS), ['well']);
});

test('kinds this version does not know are left out', () => {
  assert.deepEqual(recentRow(['zeppelin', 'well', 'well'], null, ORDER_SPECS), ['well']);
});

test('the list is kept with the settings, and nonsense is not', () => {
  assert.deepEqual(parseSettings('{"recent":["well"]}'), { recent: ['well'] });
  assert.deepEqual(parseSettings('{"recent":[1]}'), {});
  assert.deepEqual(parseSettings('{"recent":"well"}'), {});
});

test('the heading says goal until something repeatable was built', () => {
  assert.equal(recentIsGoal([], ORDER_SPECS), true);
  assert.equal(recentIsGoal(['arch', 'zeppelin'], ORDER_SPECS), true);
  assert.equal(recentIsGoal(['well'], ORDER_SPECS), false);
});

test('a pinned kind keeps its place however much else is built', () => {
  const pinned = togglePin([], 'housing', ORDER_SPECS);
  const recent = build('housing', 'farm', 'well', 'school', 'clinic', 'library');
  assert.deepEqual(recentRow(recent, null, ORDER_SPECS, pinned), ['housing', 'library', 'clinic', 'school']);
});

test('holding again unpins, and a full row takes no more', () => {
  let pinned = [];
  for (const kind of ['housing', 'farm', 'well', 'school']) pinned = togglePin(pinned, kind, ORDER_SPECS);
  assert.deepEqual(togglePin(pinned, 'clinic', ORDER_SPECS), pinned);
  assert.deepEqual(togglePin(pinned, 'farm', ORDER_SPECS), ['housing', 'well', 'school']);
  assert.deepEqual(togglePin([], 'arch', ORDER_SPECS), []);
  assert.deepEqual(togglePin(['zeppelin'], 'well', ORDER_SPECS), ['well']);
});

test('the pinned list is kept with the settings, and nonsense is not', () => {
  assert.deepEqual(parseSettings('{"pinned":["well"]}'), { pinned: ['well'] });
  assert.deepEqual(parseSettings('{"pinned":[1]}'), {});
  assert.equal(recentIsGoal([], ORDER_SPECS, ['well']), false);
});
