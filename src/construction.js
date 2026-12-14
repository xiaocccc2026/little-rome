'use strict';

const CONSTRUCTION_STATUSES = Object.freeze(['queued', 'blocked', 'building', 'complete']);

function assertFiniteNonNegative(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function assertCoordinate(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function validateInput(projects, options) {
  if (!Array.isArray(projects)) throw new TypeError('projects must be an array');
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be an object');
  }
  if (options.budget !== undefined) assertFiniteNonNegative(options.budget, 'budget');

  const seenIds = new Set();
  for (const project of projects) {
    if (!project || typeof project !== 'object' || Array.isArray(project)) {
      throw new TypeError('Each project must be an object');
    }
    if (typeof project.id !== 'string' || project.id === '') {
      throw new TypeError('project.id must be a non-empty string');
    }
    if (seenIds.has(project.id)) throw new RangeError(`Duplicate project id: ${project.id}`);
    seenIds.add(project.id);

    assertCoordinate(project.x, 'project.x');
    assertCoordinate(project.y, 'project.y');
    for (const field of [
      'cost',
      'materialsRequired',
      'materialsDelivered',
      'workersRequired',
      'workersAssigned'
    ]) {
      assertFiniteNonNegative(project[field], `project.${field}`);
    }
    if (typeof project.progress !== 'number' ||
        !Number.isFinite(project.progress) || project.progress < 0 || project.progress > 100) {
      throw new RangeError('project.progress must be a finite number between 0 and 100');
    }
    if (project.priority !== undefined &&
        (typeof project.priority !== 'number' || !Number.isFinite(project.priority))) {
      throw new RangeError('project.priority must be a finite number');
    }
    if (project.roadConnected !== undefined && typeof project.roadConnected !== 'boolean') {
      throw new TypeError('project.roadConnected must be a boolean');
    }
  }
}

function analyzeConstructionQueue(projects, options = {}) {
  validateInput(projects, options);

  const orderedProjects = projects
    .map((project, index) => ({ project, index }))
    .sort((left, right) =>
      (right.project.priority ?? 0) - (left.project.priority ?? 0) || left.index - right.index
    );
  let remainingBudget = options.budget ?? null;
  let allocatedBudget = 0;
  const fundingById = new Map();

  for (const { project } of orderedProjects) {
    if (project.progress >= 100) {
      fundingById.set(project.id, true);
      continue;
    }
    const funded = remainingBudget === null || project.cost <= remainingBudget;
    fundingById.set(project.id, funded);
    if (funded) {
      allocatedBudget += project.cost;
      if (!Number.isFinite(allocatedBudget)) {
        throw new RangeError('allocated budget must remain finite');
      }
      if (remainingBudget !== null) remainingBudget -= project.cost;
    }
  }

  const results = projects.map((project) => {
    const roadConnected = project.roadConnected ?? false;
    const materialsReady = project.materialsDelivered >= project.materialsRequired;
    const workersReady = project.workersAssigned >= project.workersRequired;
    const funded = fundingById.get(project.id);
    const blockers = [];
    if (project.progress < 100) {
      if (!roadConnected) blockers.push('road');
      if (!materialsReady) blockers.push('materials');
      if (!workersReady) blockers.push('workers');
      if (!funded) blockers.push('budget');
    }

    let status;
    if (project.progress >= 100) {
      status = 'complete';
    } else if (blockers.length > 0) {
      status = 'blocked';
    } else if (project.progress === 0) {
      status = 'queued';
    } else {
      status = 'building';
    }

    return {
      id: project.id,
      status,
      funded,
      roadConnected,
      materialsReady,
      workersReady,
      progress: project.progress,
      blockers
    };
  });
  const statusCounts = Object.fromEntries(
    CONSTRUCTION_STATUSES.map((status) => [
      status,
      results.filter((project) => project.status === status).length
    ])
  );
  const completeCount = statusCounts.complete;

  return {
    projects: results,
    queueOrder: orderedProjects.map(({ project }) => project.id),
    summary: {
      total: projects.length,
      ...statusCounts,
      completionRate: projects.length === 0 ? 1 : completeCount / projects.length,
      allocatedBudget,
      remainingBudget
    }
  };
}

module.exports = {
  CONSTRUCTION_STATUSES,
  analyzeConstructionQueue
};
