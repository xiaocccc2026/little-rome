'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
} = require('../src/city');

test('isometric grid coordinates round-trip at tile centers', () => {
  const city = createCity({ width: 5, height: 4, tileWidth: 80, tileHeight: 40 });
  const point = gridToIsometric(city, 3, 1, 200, 100);

  assert.deepEqual(point, { x: 280, y: 180 });
  assert.deepEqual(isometricToGrid(city, point.x, point.y, 200, 100), { x: 3, y: 1 });
});

test('water tiles block roads, housing and buildings', () => {
  const city = createCity({ width: 3, height: 2, waterTiles: [[1, 0]] });

  assert.equal(city.grid[0][1].terrain, 'water');
  assert.throws(() => buildRoad(city, 1, 0), /unoccupied land/);
  buildRoad(city, 0, 0);
  assert.throws(() => zoneHousing(city, 1, 0), /unoccupied land/);
  assert.throws(() => buildBuilding(city, 'well', 1, 0), /unoccupied land/);
});

test('roads connect orthogonally and housing plots are free but require a road edge', () => {
  const city = createCity({ width: 4, height: 4, funds: 20 });

  assert.throws(() => zoneHousing(city, 1, 1), /border a road/);
  buildRoad(city, 1, 0);
  const plot = zoneHousing(city, 1, 1, { residents: 2 });
  assert.equal(plot.residents, 2);
  assert.equal(city.budget.balance, 16);
  assert.throws(() => zoneHousing(city, 2, 1), /border a road/);
});

test('construction costs and monthly maintenance update the city budget', () => {
  const city = createCity({ width: 3, height: 2, funds: 100 });
  buildRoad(city, 0, 0);
  const forum = buildBuilding(city, 'forum', 1, 0);

  assert.equal(city.budget.balance, 21);
  assert.equal(city.budget.constructionSpent, 79);
  const month = advanceMonth(city);
  assert.equal(month.maintenance, 1.1);
  assert.equal(month.balance, 19.9);
  assert.equal(city.budget.maintenancePaid, 1.1);
  assert.throws(() => buildBuilding(city, 'forum', 0, 1), /Insufficient funds/);
});

test('recruiters walk only cardinal roads and staff buildings from recruited residents', () => {
  const city = createCity({ width: 5, height: 3, funds: 500 });
  buildRoad(city, 0, 1);
  buildRoad(city, 1, 1);
  buildRoad(city, 2, 1);
  const plot = zoneHousing(city, 0, 0, { residents: 2 });
  zoneHousing(city, 2, 0, { residents: 4 });
  const forum = buildBuilding(city, 'forum', 3, 1);
  const recruiter = createRecruiter(city, { x: 0, y: 1, capacity: 4 });

  assert.equal(recruiter.workersRecruited, 1);
  stepRecruiter(city, recruiter);
  assert.deepEqual({ x: recruiter.x, y: recruiter.y }, { x: 1, y: 1 });
  stepRecruiter(city, recruiter);
  assert.deepEqual({ x: recruiter.x, y: recruiter.y }, { x: 2, y: 1 });
  stepRecruiter(city, recruiter, 2);
  assert.equal(recruiter.workersRecruited, 3);
  assert.equal(city.laborPool.available, 3);
  assert.equal(plot.workersRecruited, 2);

  assert.equal(getBuildingEfficiency(forum), 0);
  assert.equal(staffBuilding(city, forum.id, 6), 3);
  assert.equal(getBuildingEfficiency(forum), 0.5);
  assert.equal(city.laborPool.available, 0);
});

test('recruiters backtrack at road ends and do not recruit the same resident twice', () => {
  const city = createCity({ width: 3, height: 2 });
  buildRoad(city, 0, 1);
  buildRoad(city, 1, 1);
  zoneHousing(city, 1, 0, { residents: 1 });
  const recruiter = createRecruiter(city, { x: 0, y: 1, capacity: 5 });

  stepRecruiter(city, recruiter, 3);

  assert.equal(recruiter.workersRecruited, 1);
  assert.deepEqual({ x: recruiter.x, y: recruiter.y }, { x: 1, y: 1 });
});

test('invalid dimensions, terrain coordinates and worker counts are rejected', () => {
  assert.throws(() => createCity({ width: 0, height: 2 }), /width/);
  assert.throws(() => createCity({ width: 2, height: 2, waterTiles: [[2, 0]] }), /outside/);
  const city = createCity({ width: 2, height: 2 });
  buildRoad(city, 0, 0);
  zoneHousing(city, 0, 1);
  assert.throws(() => addResidents(city, 0, 1, -1), /count/);
});

test('housing upgrades when water, food, market and temple services are covered', () => {
  const result = evaluateHousingUpgrade(
    { level: 3 },
    { water: true, food: true, market: true, temple: true }
  );

  assert.deepEqual(result, {
    level: 4,
    change: 1,
    reasons: ['All required services are covered']
  });
});

test('missing water coverage downgrades housing', () => {
  const result = evaluateHousingUpgrade(
    { level: 3 },
    { water: false, food: true, market: true, temple: true }
  );

  assert.deepEqual(result, {
    level: 2,
    change: -1,
    reasons: ['Missing water coverage']
  });
});

test('housing stays within the minimum and maximum levels', () => {
  const services = { water: true, food: true, market: true, temple: true };

  assert.deepEqual(evaluateHousingUpgrade({ level: 20 }, services), {
    level: 20,
    change: 0,
    reasons: [
      'All required services are covered',
      'Housing is already at the maximum level'
    ]
  });
  assert.deepEqual(evaluateHousingUpgrade(
    { level: 1 },
    { ...services, water: false }
  ), {
    level: 1,
    change: 0,
    reasons: [
      'Missing water coverage',
      'Housing is already at the minimum level'
    ]
  });
});

test('housing evaluation rejects invalid house levels and service coverage', () => {
  assert.throws(() => evaluateHousingUpgrade(null, {}), /housing object/);
  assert.throws(
    () => evaluateHousingUpgrade({ level: 0 }, {}),
    /house\.level/
  );
  assert.throws(
    () => evaluateHousingUpgrade({ level: 21 }, {}),
    /must not exceed/
  );
  assert.throws(
    () => evaluateHousingUpgrade({ level: 1 }, { water: true }),
    /food coverage/
  );
  assert.throws(
    () => evaluateHousingUpgrade(
      { level: 1 },
      { water: true, food: true, market: true, temple: 'yes' }
    ),
    /temple coverage/
  );
});
