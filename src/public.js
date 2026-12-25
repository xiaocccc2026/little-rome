const GODS = Object.freeze(['Ceres', 'Neptune', 'Mercury', 'Mars', 'Venus']);

// Cost, footprint (tiles) and labor follow docs/data-standards.md
// (Augustus defaults). Monthly maintenance and coverage range are ours:
// data-standards has no maintenance column. `clinic` follows the doctor
// row (1x1, 30, 5); there is no clinic row in the table.
const PUBLIC_BUILDINGS = Object.freeze({
  temple: Object.freeze({
    category: 'worship', tiles: [2, 2],
    cost: 50, monthlyMaintenance: 1, workersRequired: 2, coverageRange: 4
  }),
  theater: Object.freeze({
    category: 'entertainment', tiles: [2, 2],
    cost: 50, monthlyMaintenance: 1, workersRequired: 8, coverageRange: 3
  }),
  amphitheater: Object.freeze({
    category: 'entertainment', tiles: [3, 3],
    cost: 100, monthlyMaintenance: 2, workersRequired: 12, coverageRange: 5
  }),
  school: Object.freeze({
    category: 'education', tiles: [2, 2],
    cost: 50, monthlyMaintenance: 1, workersRequired: 10, coverageRange: 3
  }),
  library: Object.freeze({
    category: 'education', tiles: [2, 2],
    cost: 75, monthlyMaintenance: 1, workersRequired: 20, coverageRange: 4
  }),
  bathhouse: Object.freeze({
    category: 'health', tiles: [2, 2],
    cost: 50, monthlyMaintenance: 2, workersRequired: 10, coverageRange: 3
  }),
  clinic: Object.freeze({
    category: 'health', tiles: [1, 1],
    cost: 30, monthlyMaintenance: 1, workersRequired: 5, coverageRange: 4
  }),
  prefecture: Object.freeze({
    category: 'safety', tiles: [1, 1],
    cost: 30, monthlyMaintenance: 1, workersRequired: 6, coverageRange: 8
  })
});

function assertCoordinate(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function assertCity(city) {
  if (!city || !Array.isArray(city.grid) || city.grid.length === 0 ||
      !Array.isArray(city.grid[0]) || city.grid[0].length === 0 ||
      city.grid.some((row) => !Array.isArray(row) || row.length !== city.grid[0].length)) {
    throw new TypeError('A city with a rectangular grid is required');
  }
}

function assertTile(city, x, y) {
  assertCoordinate(x, 'x');
  assertCoordinate(y, 'y');
  if (y >= city.grid.length || x >= city.grid[0].length) {
    throw new RangeError(`Tile (${x}, ${y}) is outside the city`);
  }
  return city.grid[y][x];
}

function createPublicBuilding(type, { x, y, god } = {}) {
  const specification = PUBLIC_BUILDINGS[type];
  if (!specification) throw new RangeError(`Unsupported public building type: ${type}`);
  assertCoordinate(x, 'x');
  assertCoordinate(y, 'y');
  if (type === 'temple' && !GODS.includes(god)) {
    throw new RangeError(`A temple god must be one of: ${GODS.join(', ')}`);
  }
  if (type !== 'temple' && god !== undefined) {
    throw new TypeError('Only temples can be dedicated to a god');
  }

  return {
    id: `${type}-${x}-${y}`,
    type,
    category: specification.category,
    x,
    y,
    ...(type === 'temple' ? { god } : {}),
    tiles: [...specification.tiles],
    cost: specification.cost,
    monthlyMaintenance: specification.monthlyMaintenance,
    workersRequired: specification.workersRequired,
    workersAssigned: 0,
    coverageRange: specification.coverageRange
  };
}

function setPublicStaffing(building, workersAssigned) {
  if (!building || !Number.isInteger(building.workersRequired)) {
    throw new TypeError('A valid public building is required');
  }
  if (!Number.isInteger(workersAssigned) || workersAssigned < 0 ||
      workersAssigned > building.workersRequired) {
    throw new RangeError(`workersAssigned must be between 0 and ${building.workersRequired}`);
  }
  return { ...building, workersAssigned };
}

function getPublicEfficiency(building) {
  if (!building || !Number.isInteger(building.workersRequired) ||
      !Number.isInteger(building.workersAssigned) || building.workersRequired < 0 ||
      building.workersAssigned < 0 || building.workersAssigned > building.workersRequired) {
    throw new TypeError('A valid staffed public building is required');
  }
  return building.workersRequired === 0
    ? 1
    : building.workersAssigned / building.workersRequired;
}

function createFestival(god, { attendees, days = 30 } = {}) {
  if (!GODS.includes(god)) {
    throw new RangeError(`Festival god must be one of: ${GODS.join(', ')}`);
  }
  if (!Number.isSafeInteger(attendees) || attendees < 0) {
    throw new RangeError('attendees must be a non-negative safe integer');
  }
  if (!Number.isSafeInteger(days) || days < 1) {
    throw new RangeError('days must be a positive safe integer');
  }
  return {
    god,
    attendees,
    days,
    cost: 20 + attendees,
    favor: Math.min(100, attendees)
  };
}

function gridKey(x, y) {
  return `${x},${y}`;
}

function createServiceWalker(city, building, route) {
  assertCity(city);
  if (!building || !PUBLIC_BUILDINGS[building.type] ||
      !Number.isInteger(building.x) || !Number.isInteger(building.y)) {
    throw new TypeError('A valid public building is required');
  }
  assertTile(city, building.x, building.y);
  if (!Array.isArray(route) || route.length === 0) {
    throw new TypeError('A service walker requires a non-empty road route');
  }

  const copiedRoute = route.map((position) => {
    if (!position || typeof position !== 'object') {
      throw new TypeError('Each route position must be an { x, y } coordinate');
    }
    const { x, y } = position;
    if (!assertTile(city, x, y).road) {
      throw new Error(`Service walker route tile (${x}, ${y}) is not a road`);
    }
    return { x, y };
  });
  const first = copiedRoute[0];
  if (Math.abs(first.x - building.x) + Math.abs(first.y - building.y) !== 1) {
    throw new Error('A service walker route must start on a road beside its building');
  }
  for (let index = 1; index < copiedRoute.length; index += 1) {
    const previous = copiedRoute[index - 1];
    const current = copiedRoute[index];
    if (Math.abs(current.x - previous.x) + Math.abs(current.y - previous.y) !== 1) {
      throw new Error('Consecutive service walker route tiles must be adjacent');
    }
  }

  return {
    buildingId: building.id,
    route: copiedRoute,
    index: 0,
    direction: 1,
    x: first.x,
    y: first.y,
    visited: new Set([gridKey(first.x, first.y)])
  };
}

function stepServiceWalker(city, walker, steps = 1) {
  assertCity(city);
  if (!walker || !Array.isArray(walker.route) || walker.route.length === 0 ||
      !(walker.visited instanceof Set)) {
    throw new TypeError('A valid service walker is required');
  }
  if (!Number.isInteger(steps) || steps < 0) {
    throw new RangeError('steps must be a non-negative integer');
  }
  for (let step = 0; step < steps; step += 1) {
    if (walker.route.length > 1) {
      if (walker.index + walker.direction < 0 ||
          walker.index + walker.direction >= walker.route.length) {
        walker.direction *= -1;
      }
      walker.index += walker.direction;
    }
    const position = walker.route[walker.index];
    if (!assertTile(city, position.x, position.y).road) {
      throw new Error(`Service walker route tile (${position.x}, ${position.y}) is not a road`);
    }
    walker.x = position.x;
    walker.y = position.y;
    walker.visited.add(gridKey(position.x, position.y));
  }
  return walker;
}

function getCoverageEffects(city, buildings, walkers) {
  assertCity(city);
  if (!Array.isArray(buildings) || !Array.isArray(walkers)) {
    throw new TypeError('buildings and walkers must be arrays');
  }

  const buildingsById = new Map(buildings.map((building) => [building.id, building]));
  const effects = {};
  city.grid.forEach((row, y) => row.forEach((tile, x) => {
    if (!tile.housing) return;
    const homeKey = gridKey(x, y);
    const homeEffects = {
      worship: 0,
      entertainment: 0,
      education: 0,
      health: 0
    };

    for (const walker of walkers) {
      const building = buildingsById.get(walker?.buildingId);
      if (!building || !walker.visited || !PUBLIC_BUILDINGS[building.type]) continue;
      const range = building.coverageRange ?? PUBLIC_BUILDINGS[building.type].coverageRange;
      const reachedHome = [...walker.visited].some((key) => {
        const [roadX, roadY] = key.split(',').map(Number);
        return Math.abs(x - roadX) + Math.abs(y - roadY) <= range;
      });
      if (reachedHome) {
        const category = PUBLIC_BUILDINGS[building.type].category;
        homeEffects[category] = Math.max(
          homeEffects[category],
          Math.round(getPublicEfficiency(building) * 100)
        );
      }
    }
    effects[homeKey] = homeEffects;
  }));
  return effects;
}

export {
  GODS,
  PUBLIC_BUILDINGS,
  createPublicBuilding,
  setPublicStaffing,
  getPublicEfficiency,
  createFestival,
  createServiceWalker,
  stepServiceWalker,
  getCoverageEffects
};
