'use strict';

const MILESTONE_METRICS = Object.freeze([
  'population',
  'culture',
  'prosperity',
  'peace',
  'favor',
  'treasury'
]);

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function evaluateMilestones(goals, metrics = {}) {
  if (!Array.isArray(goals)) {
    throw new TypeError('goals must be an array');
  }
  assertObject(metrics, 'metrics');

  for (const metric of MILESTONE_METRICS) {
    if (Object.hasOwn(metrics, metric)) {
      assertFiniteNumber(metrics[metric], `metrics.${metric}`);
    }
  }

  const ids = new Set();
  let achievedCount = 0;
  let nextGoalId = null;
  let highestProgress = -1;

  const evaluatedGoals = goals.map((goal, index) => {
    assertObject(goal, `goals[${index}]`);
    if (typeof goal.id !== 'string' || goal.id.trim() === '') {
      throw new TypeError(`goals[${index}].id must be a non-empty string`);
    }
    if (ids.has(goal.id)) {
      throw new RangeError(`Duplicate milestone id: ${goal.id}`);
    }
    ids.add(goal.id);

    if (!MILESTONE_METRICS.includes(goal.metric)) {
      throw new TypeError(`goals[${index}].metric is not a supported metric`);
    }
    if (typeof goal.target !== 'number' || !Number.isFinite(goal.target) ||
        goal.target <= 0) {
      throw new RangeError(`goals[${index}].target must be a positive finite number`);
    }

    const current = Object.hasOwn(metrics, goal.metric) ? metrics[goal.metric] : 0;
    const progress = Math.max(0, Math.min(1, current / goal.target));
    const achieved = current >= goal.target;

    if (achieved) {
      achievedCount += 1;
    } else if (progress > highestProgress) {
      highestProgress = progress;
      nextGoalId = goal.id;
    }

    return {
      id: goal.id,
      metric: goal.metric,
      target: goal.target,
      current,
      progress,
      achieved,
      remaining: Math.max(0, goal.target - current)
    };
  });

  const total = evaluatedGoals.length;
  return {
    goals: evaluatedGoals,
    summary: {
      total,
      achievedCount,
      completionRate: total === 0 ? 1 : achievedCount / total,
      allAchieved: achievedCount === total,
      nextGoalId
    }
  };
}

module.exports = { MILESTONE_METRICS, evaluateMilestones };
