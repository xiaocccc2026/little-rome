'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MILESTONE_METRICS,
  evaluateMilestones
} = require('../src/milestones');

test('exports a frozen list of supported milestone metrics', () => {
  assert.deepEqual(MILESTONE_METRICS, [
    'population', 'culture', 'prosperity', 'peace', 'favor', 'treasury'
  ]);
  assert.equal(Object.isFrozen(MILESTONE_METRICS), true);
});

test('evaluates achieved and incomplete goals with summary details', () => {
  assert.deepEqual(evaluateMilestones([
    { id: 'population', metric: 'population', target: 100 },
    { id: 'culture', metric: 'culture', target: 80 }
  ], { population: 100, culture: 20 }), {
    goals: [
      {
        id: 'population',
        metric: 'population',
        target: 100,
        current: 100,
        progress: 1,
        achieved: true,
        remaining: 0
      },
      {
        id: 'culture',
        metric: 'culture',
        target: 80,
        current: 20,
        progress: 0.25,
        achieved: false,
        remaining: 60
      }
    ],
    summary: {
      total: 2,
      achievedCount: 1,
      completionRate: 0.5,
      allAchieved: false,
      nextGoalId: 'culture'
    }
  });
});

test('clamps progress below zero and above one', () => {
  const result = evaluateMilestones([
    { id: 'low', metric: 'population', target: 10 },
    { id: 'high', metric: 'culture', target: 10 }
  ], { population: -4, culture: 20 });

  assert.deepEqual(result.goals.map(({ progress, achieved, remaining }) =>
    ({ progress, achieved, remaining })), [
    { progress: 0, achieved: false, remaining: 14 },
    { progress: 1, achieved: true, remaining: 0 }
  ]);
});

test('accepts a negative treasury balance and computes its remaining amount', () => {
  const result = evaluateMilestones([
    { id: 'funds', metric: 'treasury', target: 100 }
  ], { treasury: -25 });

  assert.deepEqual(result.goals[0], {
    id: 'funds',
    metric: 'treasury',
    target: 100,
    current: -25,
    progress: 0,
    achieved: false,
    remaining: 125
  });
});

test('selects the highest-progress incomplete goal and preserves input order on ties', () => {
  const result = evaluateMilestones([
    { id: 'first', metric: 'population', target: 100 },
    { id: 'tied', metric: 'culture', target: 100 },
    { id: 'lower', metric: 'treasury', target: 100 }
  ], { population: 40, culture: 40, treasury: 10 });

  assert.equal(result.summary.nextGoalId, 'first');
});

test('empty goals are complete and have a full completion rate', () => {
  assert.deepEqual(evaluateMilestones([]), {
    goals: [],
    summary: {
      total: 0,
      achievedCount: 0,
      completionRate: 1,
      allAchieved: true,
      nextGoalId: null
    }
  });
});

test('defaults missing metrics to zero, ignores unknown metrics, and handles all achieved goals', () => {
  const result = evaluateMilestones([
    { id: 'peace', metric: 'peace', target: 1 }
  ], { population: 100, unknown: NaN, peace: 1 });

  assert.equal(result.goals[0].current, 1);
  assert.equal(result.summary.allAchieved, true);
  assert.equal(result.summary.nextGoalId, null);
});

test('rejects invalid goals and duplicate identifiers', () => {
  for (const goals of [
    {},
    [null],
    [{ id: ' ', metric: 'population', target: 1 }],
    [{ id: 'x', metric: 'unknown', target: 1 }],
    [{ id: 'x', metric: 'population', target: 0 }],
    [{ id: 'x', metric: 'population', target: Infinity }],
    [
      { id: 'x', metric: 'population', target: 1 },
      { id: 'x', metric: 'peace', target: 1 }
    ]
  ]) {
    assert.throws(() => evaluateMilestones(goals));
  }
});

test('rejects invalid metrics object and non-finite known metric values', () => {
  for (const metrics of [null, [], { population: NaN }, { treasury: Infinity }]) {
    assert.throws(() => evaluateMilestones([], metrics));
  }
});

test('does not mutate goals or metrics', () => {
  const goals = [{ id: 'city', metric: 'population', target: 100 }];
  const metrics = { population: 45, ignored: { mutable: true } };
  const originalGoals = structuredClone(goals);
  const originalMetrics = structuredClone(metrics);

  evaluateMilestones(goals, metrics);

  assert.deepEqual(goals, originalGoals);
  assert.deepEqual(metrics, originalMetrics);
});
