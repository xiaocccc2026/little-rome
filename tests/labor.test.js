'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_PRIORITIES,
  allocateLabor
} = require('../src/labor');

test('DEFAULT_PRIORITIES has correct order', () => {
  assert.deepEqual(DEFAULT_PRIORITIES, [
    'water',
    'food',
    'public',
    'military',
    'entertainment'
  ]);
});

test('allocateLabor - sufficient labor meets all demands', () => {
  const buildings = [
    { id: 'well-1', demand: 4, priority: 'water' },
    { id: 'farm-1', demand: 6, priority: 'food' },
    { id: 'forum-1', demand: 5, priority: 'public' },
    { id: 'barracks-1', demand: 8, priority: 'military' },
    { id: 'theater-1', demand: 3, priority: 'entertainment' }
  ];
  const result = allocateLabor(30, buildings);
  
  assert.equal(result.remainingLabor, 4);
  assert.deepEqual(result.allocations.map(a => a.allocated), [4, 6, 5, 8, 3]);
  assert.deepEqual(result.allocations.map(a => a.efficiency), [1, 1, 1, 1, 1]);
  assert.deepEqual(result.allocations.map(a => a.idle), [false, false, false, false, false]);
});

test('allocateLabor - insufficient labor cuts low priority first', () => {
  const buildings = [
    { id: 'well-1', demand: 4, priority: 'water' },
    { id: 'farm-1', demand: 6, priority: 'food' },
    { id: 'forum-1', demand: 5, priority: 'public' },
    { id: 'barracks-1', demand: 8, priority: 'military' },
    { id: 'theater-1', demand: 3, priority: 'entertainment' }
  ];
  const result = allocateLabor(12, buildings);
  
  // Water=4, Food=6, Public=2 (remaining), Military=0, Entertainment=0
  assert.equal(result.remainingLabor, 0);
  assert.deepEqual(result.allocations.map(a => a.allocated), [4, 6, 2, 0, 0]);
  assert.deepEqual(result.allocations.map(a => Math.round(a.efficiency * 100)), [100, 100, 40, 0, 0]);
  assert.deepEqual(result.allocations.map(a => a.idle), [false, false, false, true, true]);
});

test('allocateLabor - zero labor marks all as idle', () => {
  const buildings = [
    { id: 'well-1', demand: 4, priority: 'water' },
    { id: 'farm-1', demand: 6, priority: 'food' }
  ];
  const result = allocateLabor(0, buildings);
  
  assert.equal(result.remainingLabor, 0);
  assert.deepEqual(result.allocations.map(a => a.allocated), [0, 0]);
  assert.deepEqual(result.allocations.map(a => a.efficiency), [0, 0]);
  assert.deepEqual(result.allocations.map(a => a.idle), [true, true]);
});

test('allocateLabor - custom priority order overrides default', () => {
  const buildings = [
    { id: 'theater-1', demand: 5, priority: 'entertainment' },
    { id: 'barracks-1', demand: 5, priority: 'military' },
    { id: 'well-1', demand: 5, priority: 'water' }
  ];
  const customPriorities = ['entertainment', 'military', 'water'];
  const result = allocateLabor(8, buildings, customPriorities);
  
  // Entertainment=5, Military=3, Water=0
  assert.equal(result.remainingLabor, 0);
  assert.deepEqual(result.allocations.map(a => a.allocated), [5, 3, 0]);
  assert.deepEqual(result.allocations.map(a => a.idle), [false, false, true]);
});

test('allocateLabor - idle flag set when allocated is zero but demand > 0', () => {
  const buildings = [
    { id: 'well-1', demand: 5, priority: 'water' },
    { id: 'farm-1', demand: 5, priority: 'food' },
    { id: 'theater-1', demand: 5, priority: 'entertainment' }
  ];
  const result = allocateLabor(5, buildings);
  
  // Water gets all 5, others get 0
  assert.deepEqual(result.allocations[0].idle, false); // water got 5
  assert.deepEqual(result.allocations[1].idle, true);  // food got 0
  assert.deepEqual(result.allocations[2].idle, true);  // entertainment got 0
});

test('allocateLabor - does not mutate input arrays or objects', () => {
  const buildings = [
    { id: 'well-1', demand: 5, priority: 'water' },
    { id: 'farm-1', demand: 5, priority: 'food' }
  ];
  const originalBuildings = JSON.parse(JSON.stringify(buildings));
  const priorities = ['food', 'water'];
  const originalPriorities = [...priorities];
  
  allocateLabor(8, buildings, priorities);
  
  assert.deepEqual(buildings, originalBuildings);
  assert.deepEqual(priorities, originalPriorities);
});

test('allocateLabor - same priority uses input order (stable)', () => {
  const buildings = [
    { id: 'well-a', demand: 4, priority: 'water' },
    { id: 'well-b', demand: 4, priority: 'water' },
    { id: 'well-c', demand: 4, priority: 'water' }
  ];
  const result = allocateLabor(8, buildings);
  
  // First two get full, third gets 0
  assert.equal(result.allocations[0].id, 'well-a');
  assert.equal(result.allocations[0].allocated, 4);
  assert.equal(result.allocations[1].id, 'well-b');
  assert.equal(result.allocations[1].allocated, 4);
  assert.equal(result.allocations[2].id, 'well-c');
  assert.equal(result.allocations[2].allocated, 0);
});

test('allocateLabor - throws on negative totalLabor', () => {
  assert.throws(() => allocateLabor(-1, []), /totalLabor must be a non-negative finite number/);
});

test('allocateLabor - throws on non-finite totalLabor', () => {
  assert.throws(() => allocateLabor(NaN, []), /totalLabor must be a non-negative finite number/);
  assert.throws(() => allocateLabor(Infinity, []), /totalLabor must be a non-negative finite number/);
});

test('allocateLabor - throws on non-array buildings', () => {
  assert.throws(() => allocateLabor(10, 'not-an-array'), /buildings must be an array/);
  assert.throws(() => allocateLabor(10, null), /buildings must be an array/);
});

test('allocateLabor - throws on building without id', () => {
  assert.throws(() => allocateLabor(10, [{ demand: 5, priority: 'water' }]), /Each building must have a non-empty string id/);
  assert.throws(() => allocateLabor(10, [{ id: '', demand: 5, priority: 'water' }]), /Each building must have a non-empty string id/);
  assert.throws(() => allocateLabor(10, [{ id: 123, demand: 5, priority: 'water' }]), /Each building must have a non-empty string id/);
});

test('allocateLabor - throws on duplicate building id', () => {
  const buildings = [
    { id: 'well-1', demand: 5, priority: 'water' },
    { id: 'well-1', demand: 5, priority: 'food' }
  ];
  assert.throws(() => allocateLabor(10, buildings), /Duplicate building id: well-1/);
});

test('allocateLabor - throws on negative demand', () => {
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: -1, priority: 'water' }]), /demand must be a non-negative finite number/);
});

test('allocateLabor - throws on non-finite demand', () => {
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: NaN, priority: 'water' }]), /demand must be a non-negative finite number/);
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: Infinity, priority: 'water' }]), /demand must be a non-negative finite number/);
});

test('allocateLabor - throws on missing priority', () => {
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: 5 }]), /must have a priority string/);
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: 5, priority: '' }]), /must have a priority string/);
  assert.throws(() => allocateLabor(10, [{ id: 'well-1', demand: 5, priority: 123 }]), /must have a priority string/);
});

test('allocateLabor - throws on invalid priorities array', () => {
  assert.throws(() => allocateLabor(10, [], 'not-an-array'), /priorities must be an array/);
  assert.throws(() => allocateLabor(10, [], null), /priorities must be an array/);
});

test('allocateLabor - throws on empty priority string', () => {
  assert.throws(() => allocateLabor(10, [], ['water', '']), /Each priority must be a non-empty string/);
  assert.throws(() => allocateLabor(10, [], ['water', 123]), /Each priority must be a non-empty string/);
});

test('allocateLabor - throws on duplicate priority', () => {
  assert.throws(() => allocateLabor(10, [], ['water', 'water']), /Duplicate priority: water/);
});

test('allocateLabor - zero demand building gets efficiency 1', () => {
  const buildings = [
    { id: 'well-1', demand: 0, priority: 'water' },
    { id: 'farm-1', demand: 5, priority: 'food' }
  ];
  const result = allocateLabor(3, buildings);
  
  // well-1 has 0 demand, gets efficiency 1 (no workers needed)
  assert.equal(result.allocations[0].demand, 0);
  assert.equal(result.allocations[0].allocated, 0);
  assert.equal(result.allocations[0].efficiency, 1);
  assert.equal(result.allocations[0].idle, false);
  
  // farm-1 gets 3 out of 5
  assert.equal(result.allocations[1].efficiency, 0.6);
});

test('allocateLabor - buildings with unknown priority go to end', () => {
  const buildings = [
    { id: 'well-1', demand: 5, priority: 'water' },
    { id: 'custom-1', demand: 5, priority: 'custom' },
    { id: 'farm-1', demand: 5, priority: 'food' }
  ];
  const result = allocateLabor(8, buildings);
  
  // water=5, food=3, custom=0 (unknown priority goes to end)
  assert.equal(result.allocations[0].id, 'well-1');
  assert.equal(result.allocations[0].allocated, 5);
  assert.equal(result.allocations[1].id, 'farm-1');
  assert.equal(result.allocations[1].allocated, 3);
  assert.equal(result.allocations[2].id, 'custom-1');
  assert.equal(result.allocations[2].allocated, 0);
});