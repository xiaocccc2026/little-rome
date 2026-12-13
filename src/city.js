'use strict';

const TILE_WIDTH = 64;
const TILE_HEIGHT = 32;
const ROAD_COST = 4;
const ROAD_MONTHLY_MAINTENANCE = 0.1;
const MAX_HOUSING_LEVEL = 20;
const REQUIRED_HOUSING_SERVICES = Object.freeze(['water', 'food', 'market', 'temple']);
const BUILDING_TYPES = Object.freeze({
  forum: Object.freeze({ cost: 75, monthlyMaintenance: 1, workersRequired: 6 }),
  market: Object.freeze({ cost: 40, monthlyMaintenance: 1, workersRequired: 5 }),
  fountain: Object.freeze({ cost: 15, monthlyMaintenance: 1, workersRequired: 4 }),
  well: Object.freeze({ cost: 5, monthlyMaintenance: 0.25, workersRequired: 0 })
});
const CARDINAL_DIRECTIONS = Object.freeze([
  Object.freeze({ x: 0, y: -1 }),
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: -1, y: 0 })
]);

function assertInteger(value, name, minimum = 0) {
  if (!Number.isInteger(value) || value < minimum) {
    throw new RangeError(`${name} must be an integer greater than or equal to ${minimum}`);
  }
}

function assertTile(city, x, y) {
  assertInteger(x, 'x');
  assertInteger(y, 'y');
  if (x >= city.width || y >= city.height) {
    throw new RangeError(`Tile (${x}, ${y}) is outside the city`);
  }
  return city.grid[y][x];
}

function neighborsOf(city, x, y) {
  return CARDINAL_DIRECTIONS
    .map(({ x: dx, y: dy }) => ({ x: x + dx, y: y + dy }))
    .filter(({ x: nx, y: ny }) => nx >= 0 && ny >= 0 && nx < city.width && ny < city.height);
}

function hasAdjacentRoad(city, x, y) {
  return neighborsOf(city, x, y).some(({ x: nx, y: ny }) => city.grid[ny][nx].road);
}

function charge(city, amount) {
  if (city.budget.balance < amount) {
    throw new RangeError(`Insufficient funds: need ${amount}, have ${city.budget.balance}`);
  }
  city.budget.balance -= amount;
  city.budget.constructionSpent += amount;
}

function gridKey(x, y) {
  return `${x},${y}`;
}

function recruitAtRoad(city, recruiter, x, y) {
  for (const { x: nx, y: ny } of neighborsOf(city, x, y)) {
    const plot = city.grid[ny][nx].housing;
    if (!plot || recruiter.workersRecruited >= recruiter.capacity) continue;

    const count = Math.min(1, plot.residents - plot.workersRecruited,
      recruiter.capacity - recruiter.workersRecruited);
    if (count > 0) {
      plot.workersRecruited += count;
      recruiter.workersRecruited += count;
      city.laborPool.available += count;
    }
  }
}

function createCity({
  width,
  height,
  funds = 1000,
  waterTiles = [],
  tileWidth = TILE_WIDTH,
  tileHeight = TILE_HEIGHT
} = {}) {
  assertInteger(width, 'width', 1);
  assertInteger(height, 'height', 1);
  if (!Number.isFinite(funds) || funds < 0) {
    throw new RangeError('funds must be a non-negative finite number');
  }
  if (!Number.isFinite(tileWidth) || tileWidth <= 0 ||
      !Number.isFinite(tileHeight) || tileHeight <= 0) {
    throw new RangeError('Tile dimensions must be positive finite numbers');
  }

  const city = {
    width,
    height,
    tileWidth,
    tileHeight,
    grid: Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({
        terrain: 'land',
        road: false,
        housing: null,
        building: null
      }))),
    budget: {
      balance: funds,
      constructionSpent: 0,
      maintenancePaid: 0,
      months: 0
    },
    laborPool: { available: 0, employed: 0 },
    buildings: [],
    recruiters: [],
    nextBuildingId: 1
  };

  if (!Array.isArray(waterTiles)) {
    throw new TypeError('waterTiles must be an array of [x, y] coordinates');
  }
  for (const coordinate of waterTiles) {
    if (!Array.isArray(coordinate) || coordinate.length !== 2) {
      throw new TypeError('Each water tile must be an [x, y] coordinate');
    }
    const [x, y] = coordinate;
    assertTile(city, x, y).terrain = 'water';
  }
  return city;
}

function gridToIsometric(city, x, y, originX = 0, originY = 0) {
  assertTile(city, x, y);
  return {
    x: originX + (x - y) * city.tileWidth / 2,
    y: originY + (x + y) * city.tileHeight / 2
  };
}

function isometricToGrid(city, screenX, screenY, originX = 0, originY = 0) {
  if (![screenX, screenY, originX, originY].every(Number.isFinite)) {
    throw new TypeError('Screen coordinates and origin must be finite numbers');
  }
  const horizontal = 2 * (screenX - originX) / city.tileWidth;
  const vertical = 2 * (screenY - originY) / city.tileHeight;
  return {
    x: Math.round((horizontal + vertical) / 2),
    y: Math.round((vertical - horizontal) / 2)
  };
}

function buildRoad(city, x, y) {
  const tile = assertTile(city, x, y);
  if (tile.terrain !== 'land' || tile.housing || tile.building) {
    throw new Error('Roads can only be built on unoccupied land');
  }
  if (!tile.road) {
    charge(city, ROAD_COST);
    tile.road = true;
  }
  return tile;
}

function zoneHousing(city, x, y, { residents = 0 } = {}) {
  const tile = assertTile(city, x, y);
  assertInteger(residents, 'residents');
  if (tile.terrain !== 'land' || tile.road || tile.housing || tile.building) {
    throw new Error('Housing plots require unoccupied land');
  }
  if (!hasAdjacentRoad(city, x, y)) {
    throw new Error('Housing plots must border a road');
  }
  tile.housing = { residents, workersRecruited: 0 };
  return tile.housing;
}

function addResidents(city, x, y, count) {
  assertInteger(count, 'count');
  const tile = assertTile(city, x, y);
  if (!tile.housing) throw new Error('Tile is not a housing plot');
  tile.housing.residents += count;
  return tile.housing.residents;
}

function buildBuilding(city, type, x, y) {
  const specification = BUILDING_TYPES[type];
  if (!specification) throw new RangeError(`Unsupported building type: ${type}`);

  const tile = assertTile(city, x, y);
  if (tile.terrain !== 'land' || tile.road || tile.housing || tile.building) {
    throw new Error('Buildings can only be built on unoccupied land');
  }
  if (!hasAdjacentRoad(city, x, y)) {
    throw new Error('Buildings must border a road');
  }

  charge(city, specification.cost);
  const building = {
    id: `${type}-${city.nextBuildingId++}`,
    type,
    x,
    y,
    cost: specification.cost,
    monthlyMaintenance: specification.monthlyMaintenance,
    workersRequired: specification.workersRequired,
    workersAssigned: 0
  };
  tile.building = building;
  city.buildings.push(building);
  return building;
}

function createRecruiter(city, { x, y, capacity = 10 } = {}) {
  assertInteger(capacity, 'capacity', 1);
  if (!assertTile(city, x, y).road) {
    throw new Error('Recruiters must start on a road');
  }
  const recruiter = {
    x,
    y,
    capacity,
    workersRecruited: 0,
    visited: new Set(),
    previous: null
  };
  city.recruiters.push(recruiter);
  recruiter.visited.add(gridKey(x, y));
  recruitAtRoad(city, recruiter, x, y);
  return recruiter;
}

function stepRecruiter(city, recruiter, steps = 1) {
  assertInteger(steps, 'steps');
  if (!city.recruiters.includes(recruiter)) {
    throw new Error('Recruiter does not belong to this city');
  }

  for (let step = 0; step < steps; step += 1) {
    const candidates = neighborsOf(city, recruiter.x, recruiter.y)
      .filter(({ x, y }) => city.grid[y][x].road);
    const unvisited = candidates.filter(({ x, y }) =>
      !recruiter.visited.has(gridKey(x, y)));
    const forward = unvisited.length > 0
      ? unvisited
      : candidates.filter(({ x, y }) =>
        !recruiter.previous || x !== recruiter.previous.x || y !== recruiter.previous.y);
    const next = forward[0] || candidates[0];
    if (!next) break;

    recruiter.previous = { x: recruiter.x, y: recruiter.y };
    recruiter.x = next.x;
    recruiter.y = next.y;
    recruiter.visited.add(gridKey(next.x, next.y));
    recruitAtRoad(city, recruiter, next.x, next.y);
  }
  return recruiter;
}

function staffBuilding(city, buildingId, requestedWorkers) {
  const building = city.buildings.find((item) => item.id === buildingId);
  if (!building) throw new Error(`Unknown building: ${buildingId}`);
  const requested = requestedWorkers === undefined
    ? building.workersRequired - building.workersAssigned
    : requestedWorkers;
  assertInteger(requested, 'requestedWorkers');

  const assigned = Math.min(
    requested,
    building.workersRequired - building.workersAssigned,
    city.laborPool.available
  );
  building.workersAssigned += assigned;
  city.laborPool.available -= assigned;
  city.laborPool.employed += assigned;
  return assigned;
}

function getBuildingEfficiency(building) {
  if (!building || !Number.isInteger(building.workersRequired) ||
      !Number.isInteger(building.workersAssigned)) {
    throw new TypeError('A valid building is required');
  }
  if (building.workersRequired === 0) return 1;
  return Math.min(1, building.workersAssigned / building.workersRequired);
}

function evaluateHousingUpgrade(house, services) {
  if (!house || typeof house !== 'object' || Array.isArray(house)) {
    throw new TypeError('A housing object is required');
  }
  assertInteger(house.level, 'house.level', 1);
  if (house.level > MAX_HOUSING_LEVEL) {
    throw new RangeError(`house.level must not exceed ${MAX_HOUSING_LEVEL}`);
  }
  if (!services || typeof services !== 'object' || Array.isArray(services)) {
    throw new TypeError('Service coverage must be an object');
  }

  for (const service of REQUIRED_HOUSING_SERVICES) {
    if (typeof services[service] !== 'boolean') {
      throw new TypeError(`${service} coverage must be a boolean`);
    }
  }
  for (const [service, covered] of Object.entries(services)) {
    if (typeof covered !== 'boolean') {
      throw new TypeError(`${service} coverage must be a boolean`);
    }
  }

  const missingServices = Object.entries(services)
    .filter(([, covered]) => !covered)
    .map(([service]) => service);
  const change = missingServices.length > 0 ? -1 : 1;
  const nextLevel = house.level + change;
  const level = Math.max(1, Math.min(MAX_HOUSING_LEVEL, nextLevel));
  const reasons = missingServices.length > 0
    ? missingServices.map((service) => `Missing ${service} coverage`)
    : ['All required services are covered'];

  if (level === house.level) {
    reasons.push(change > 0
      ? 'Housing is already at the maximum level'
      : 'Housing is already at the minimum level');
  }

  return { level, change: level - house.level, reasons };
}

function advanceMonth(city) {
  const roadCount = city.grid.reduce((count, row) =>
    count + row.filter((tile) => tile.road).length, 0);
  const maintenance = roadCount * ROAD_MONTHLY_MAINTENANCE +
    city.buildings.reduce((total, building) => total + building.monthlyMaintenance, 0);
  city.budget.balance -= maintenance;
  city.budget.maintenancePaid += maintenance;
  city.budget.months += 1;
  return { maintenance, balance: city.budget.balance };
}

module.exports = {
  BUILDING_TYPES,
  ROAD_COST,
  createCity,
  gridToIsometric,
  isometricToGrid,
  buildRoad,
  zoneHousing,
  addResidents,
  buildBuilding,
  createRecruiter,
  stepRecruiter,
  staffBuilding,
  getBuildingEfficiency,
  evaluateHousingUpgrade,
  advanceMonth
};
