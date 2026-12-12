'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  GODS,
  createPublicBuilding,
  setPublicStaffing,
  getPublicEfficiency,
  createFestival,
  createServiceWalker,
  stepServiceWalker,
  getCoverageEffects
} = require('../src/public.js');

function makeCity(width, height) {
  return {
    grid: Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ road: false, housing: null })))
  };
}

test('defines five Roman gods and creates temples dedicated to them', () => {
  assert.deepEqual(GODS, ['Ceres', 'Neptune', 'Mercury', 'Mars', 'Venus']);
  for (const god of GODS) {
    assert.equal(createPublicBuilding('temple', { x: 1, y: 1, god }).god, god);
  }
  assert.throws(() => createPublicBuilding('temple', { x: 0, y: 0 }), /temple god/);
});

test('festival output is bounded and validates its inputs', () => {
  assert.deepEqual(createFestival('Mars', { attendees: 80, days: 7 }), {
    god: 'Mars',
    attendees: 80,
    days: 7,
    cost: 100,
    favor: 80
  });
  assert.equal(createFestival('Venus', { attendees: 150 }).favor, 100);
  assert.throws(() => createFestival('Apollo', { attendees: 10 }), /Festival god/);
  assert.throws(() => createFestival('Ceres', { attendees: -1 }), /attendees/);
});

test('public facilities expose entertainment, education, and health services', () => {
  for (const [type, category] of [
    ['theater', 'entertainment'],
    ['amphitheater', 'entertainment'],
    ['school', 'education'],
    ['library', 'education'],
    ['bath', 'health'],
    ['clinic', 'health']
  ]) {
    assert.equal(createPublicBuilding(type, { x: 0, y: 0 }).category, category);
  }
});

test('staffing determines facility effect and rejects overstaffing', () => {
  const building = createPublicBuilding('clinic', { x: 0, y: 0 });
  assert.equal(getPublicEfficiency(building), 0);
  const staffed = setPublicStaffing(building, 3);
  assert.equal(getPublicEfficiency(staffed), 0.6);
  assert.equal(building.workersAssigned, 0);
  assert.throws(() => setPublicStaffing(building, 6), /workersAssigned/);
});

test('service walkers patrol connected road tiles and coverage reflects staffing', () => {
  const city = makeCity(5, 3);
  for (const x of [1, 2, 3]) city.grid[1][x].road = true;
  city.grid[2][4].housing = { residents: 10 };
  const building = setPublicStaffing(
    createPublicBuilding('theater', { x: 1, y: 0 }),
    3
  );
  const walker = createServiceWalker(city, building, [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 }
  ]);
  assert.equal(getCoverageEffects(city, [building], [walker])['4,2'].entertainment, 0);
  stepServiceWalker(city, walker);
  assert.equal(getCoverageEffects(city, [building], [walker])['4,2'].entertainment, 60);
  assert.equal(walker.x, 2);
  assert.equal(walker.y, 1);
  stepServiceWalker(city, walker, 2);
  assert.equal(walker.x, 2);
  assert.equal(walker.y, 1);
});

test('walkers require adjacent roads and reject disconnected route steps', () => {
  const city = makeCity(4, 3);
  city.grid[1][1].road = true;
  city.grid[1][3].road = true;
  const building = createPublicBuilding('bath', { x: 1, y: 0 });
  const stationaryWalker = createServiceWalker(city, building, [{ x: 1, y: 1 }]);
  stepServiceWalker(city, stationaryWalker, 2);
  assert.equal(stationaryWalker.index, 0);
  assert.throws(
    () => createServiceWalker(city, building, [{ x: 3, y: 1 }]),
    /beside its building/
  );
  assert.throws(
    () => createServiceWalker(city, building, [{ x: 1, y: 1 }, { x: 3, y: 1 }]),
    /adjacent/
  );
});
