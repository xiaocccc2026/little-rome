'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  CONSTRUCTION_STATUSES,
  analyzeConstructionQueue
} = require('../src/construction');

function makeProject(id, overrides = {}) {
  return {
    id,
    x: 0,
    y: 0,
    cost: 1,
    materialsRequired: 1,
    materialsDelivered: 1,
    workersRequired: 1,
    workersAssigned: 1,
    progress: 0,
    roadConnected: true,
    ...overrides
  };
}

test('budget is allocated by descending priority and stable input order', () => {
  const projects = [
    makeProject('low', { cost: 5, priority: 1 }),
    makeProject('high-first', { cost: 7, priority: 10 }),
    makeProject('high-second', { cost: 3, priority: 10 })
  ];

  const result = analyzeConstructionQueue(projects, { budget: 10 });

  assert.deepEqual(result.queueOrder, ['high-first', 'high-second', 'low']);
  assert.deepEqual(result.projects.map(({ id }) => id), ['low', 'high-first', 'high-second']);
  assert.deepEqual(result.projects.map(({ funded }) => funded), [false, true, true]);
  assert.equal(result.summary.allocatedBudget, 10);
  assert.equal(result.summary.remainingBudget, 0);
});

test('an unaffordable project does not consume budget needed by a later project', () => {
  const result = analyzeConstructionQueue([
    makeProject('too-expensive', { cost: 4, priority: 2 }),
    makeProject('affordable', { cost: 2, priority: 1 })
  ], { budget: 3 });

  assert.deepEqual(result.projects.map(({ funded, blockers }) => ({ funded, blockers })), [
    { funded: false, blockers: ['budget'] },
    { funded: true, blockers: [] }
  ]);
  assert.equal(result.summary.allocatedBudget, 2);
  assert.equal(result.summary.remainingBudget, 1);
});

test('blockers report missing road, materials, workers, and budget in the specified order', () => {
  const result = analyzeConstructionQueue([
    makeProject('blocked', {
      roadConnected: false,
      materialsDelivered: 0,
      workersAssigned: 0,
      cost: 1
    })
  ], { budget: 0 });

  assert.deepEqual(result.projects[0], {
    id: 'blocked',
    status: 'blocked',
    funded: false,
    roadConnected: false,
    materialsReady: false,
    workersReady: false,
    progress: 0,
    blockers: ['road', 'materials', 'workers', 'budget']
  });
  assert.deepEqual(CONSTRUCTION_STATUSES, ['queued', 'blocked', 'building', 'complete']);
  assert.equal(Object.isFrozen(CONSTRUCTION_STATUSES), true);
});

test('ready projects distinguish queued, building, and complete states', () => {
  const result = analyzeConstructionQueue([
    makeProject('queued', { progress: 0 }),
    makeProject('building', { progress: 35 }),
    makeProject('complete', { progress: 100, roadConnected: false })
  ]);

  assert.deepEqual(result.projects.map(({ status, blockers }) => ({ status, blockers })), [
    { status: 'queued', blockers: [] },
    { status: 'building', blockers: [] },
    { status: 'complete', blockers: [] }
  ]);
  assert.equal(result.projects[2].funded, true);
  assert.equal(result.summary.completionRate, 1 / 3);
});

test('empty projects are complete by rate and unlimited budget is reported as null', () => {
  const result = analyzeConstructionQueue([]);

  assert.deepEqual(result, {
    projects: [],
    queueOrder: [],
    summary: {
      total: 0,
      queued: 0,
      blocked: 0,
      building: 0,
      complete: 0,
      completionRate: 1,
      allocatedBudget: 0,
      remainingBudget: null
    }
  });
});

test('default priority and road connectivity are applied without mutating projects', () => {
  const projects = [makeProject('default', { priority: undefined, roadConnected: undefined })];
  const before = structuredClone(projects);

  const result = analyzeConstructionQueue(projects);

  assert.deepEqual(projects, before);
  assert.deepEqual(result.queueOrder, ['default']);
  assert.equal(result.projects[0].roadConnected, false);
  assert.deepEqual(result.projects[0].blockers, ['road']);
});

test('rejects invalid project lists, objects, ids, coordinates, and duplicate ids', () => {
  assert.throws(() => analyzeConstructionQueue(null), /projects must be an array/);
  assert.throws(() => analyzeConstructionQueue([null]), /Each project must be an object/);
  assert.throws(() => analyzeConstructionQueue([makeProject('')]), /non-empty string/);
  assert.throws(() => analyzeConstructionQueue([
    makeProject('same'),
    makeProject('same')
  ]), /Duplicate project id/);
  assert.throws(() => analyzeConstructionQueue([makeProject('bad', { x: 0.5 })]), /project.x/);
});

test('rejects invalid project quantities, progress, priority, and road flag', () => {
  for (const invalid of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => analyzeConstructionQueue([makeProject('bad', { cost: invalid })]));
  }
  for (const progress of [-1, 100.1, NaN, Infinity]) {
    assert.throws(() => analyzeConstructionQueue([makeProject('bad', { progress })]), /progress/);
  }
  assert.throws(
    () => analyzeConstructionQueue([makeProject('bad', { priority: Infinity })]),
    /priority/
  );
  assert.throws(
    () => analyzeConstructionQueue([makeProject('bad', { roadConnected: 1 })]),
    /roadConnected/
  );
});

test('rejects invalid options and budget', () => {
  assert.throws(() => analyzeConstructionQueue([], null), /options must be an object/);
  for (const budget of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => analyzeConstructionQueue([], { budget }), /budget/);
  }
});
