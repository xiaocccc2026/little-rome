'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CROP_BASE_YIELD, analyzeFarmProduction } = require('../src/farm-production.js');

const farm = (over = {}) => ({ id: 'f1', crop: 'wheat', workers: 10, maxWorkers: 10, fertility: 1, distanceToGranary: 0, ...over });

test('CROP_BASE_YIELD frozen with spec values', () => {
  assert.deepEqual({ ...CROP_BASE_YIELD }, { wheat: 12, vegetables: 10, olives: 8, grapes: 9, fruit: 11, pigs: 7 });
  assert.ok(Object.isFrozen(CROP_BASE_YIELD));
});
test('full farm gross equals delivered at distance 0', () => {
  const r = analyzeFarmProduction([farm()]);
  assert.equal(r.farms[0].status, 'full');
  assert.equal(r.farms[0].grossYield, 120);
  assert.equal(r.farms[0].deliveredYield, 120);
  assert.equal(r.summary.bestFarmId, 'f1');
});
test('idle and understaffed status', () => {
  const r = analyzeFarmProduction([farm({ id: 'a', workers: 0 }), farm({ id: 'b', workers: 5 })]);
  assert.equal(r.farms[0].status, 'idle');
  assert.equal(r.farms[1].status, 'understaffed');
  assert.equal(r.farms[1].staffingRate, 0.5);
  assert.equal(r.summary.idleCount, 1);
});
test('workers above max are capped', () => {
  const r = analyzeFarmProduction([farm({ workers: 25 })]);
  assert.equal(r.farms[0].effectiveWorkers, 10);
  assert.equal(r.farms[0].grossYield, 120);
});
test('fertility and season multiplier scale gross', () => {
  const r = analyzeFarmProduction([farm({ fertility: 0.5 })], { seasonMultiplier: 2 });
  assert.equal(r.farms[0].grossYield, 120);
});
test('distance spoilage reduces delivered, floors at zero', () => {
  const r = analyzeFarmProduction([farm({ distanceToGranary: 10 })]);
  assert.equal(r.farms[0].deliveredYield, 108);
  assert.equal(r.farms[0].spoilage, 12);
  const far = analyzeFarmProduction([farm({ distanceToGranary: 500 })]);
  assert.equal(far.farms[0].deliveredYield, 0);
  assert.equal(far.summary.bestFarmId, null);
});
test('byCrop sorted desc, ties by crop name', () => {
  const r = analyzeFarmProduction([
    farm({ id: 'a', crop: 'pigs', workers: 10 }),
    farm({ id: 'b', crop: 'wheat', workers: 10 }),
    farm({ id: 'c', crop: 'wheat', workers: 5 }),
  ]);
  assert.deepEqual(r.summary.byCrop.map((c) => c.crop), ['wheat', 'pigs']);
  assert.equal(r.summary.byCrop[0].farmCount, 2);
  assert.equal(r.summary.byCrop[0].deliveredYield, 180);
});
test('bestFarmId tie keeps input order', () => {
  const r = analyzeFarmProduction([farm({ id: 'first' }), farm({ id: 'second' })]);
  assert.equal(r.summary.bestFarmId, 'first');
});
test('empty array summary', () => {
  const r = analyzeFarmProduction([]);
  assert.equal(r.summary.farmCount, 0);
  assert.equal(r.summary.totalDeliveredYield, 0);
  assert.equal(r.summary.bestFarmId, null);
  assert.deepEqual(r.summary.byCrop, []);
});
test('invalid inputs throw', () => {
  assert.throws(() => analyzeFarmProduction('x'));
  assert.throws(() => analyzeFarmProduction([farm({ crop: 'rice' })]));
  assert.throws(() => analyzeFarmProduction([farm({ fertility: 1.5 })]));
  assert.throws(() => analyzeFarmProduction([farm({ workers: -1 })]));
  assert.throws(() => analyzeFarmProduction([farm({ maxWorkers: 0 })]));
  assert.throws(() => analyzeFarmProduction([farm(), farm()]));
  assert.throws(() => analyzeFarmProduction([farm()], { spoilagePerTile: 2 }));
  assert.throws(() => analyzeFarmProduction([farm()], { seasonMultiplier: -1 }));
});
test('does not mutate input', () => {
  const input = [farm()];
  const snapshot = JSON.stringify(input);
  analyzeFarmProduction(input, { seasonMultiplier: 0.5 });
  assert.equal(JSON.stringify(input), snapshot);
});
