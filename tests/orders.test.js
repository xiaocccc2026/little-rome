import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameState, immigrationOutlook, settleCityMonth } from '../src/game-state.js';
import { isDistrict } from '../src/districts.js';
import { riverKind } from '../src/pixel-art.js';
import {
  ORDER_COSTS, advanceProject, completeProject, placeOrder, planOrder, reachableRoads, takenTiles
} from '../src/orders.js';

// The districts have one place each: tests/districts.test.js. The arena
// and the aqueduct have rules of their own: tests/landmarks.test.js, and this
// city has its theater already: tests/theater.test.js.
const KINDS = Object.keys(ORDER_COSTS).filter((kind) => !isDistrict(kind) && !['arena', 'lighthouse', 'circus', 'aqueduct', 'theater'].includes(kind));
// Enough for anything, the arch included.
const rich = () => {
  const city = createGameState();
  city.denarii = 50000;
  city.stock.marble = 40;
  city.visitors.met.poet = 1; // the statue waits (#56)
  return city;
};
const key = ([x, y]) => `${x},${y}`;
const build = (city, kind, turn) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  while (!advanceProject(project, 3, 1));
  return completeProject(city, project);
};

test('prices are the ones the design sets', () => {
  // docs/data-standards.md, via src/public.js for the public buildings.
  assert.deepEqual(ORDER_COSTS, {
    road: 4, housing: 10, farm: 40, 'vegetable-farm': 40,
    school: 50, bathhouse: 50, library: 75, well: 5, prefecture: 30, 'small-temple': 50, clinic: 30, theater: 50,
    'clay-pit': 40, workshop: 40, 'olive-farm': 40, 'oil-press': 50, vineyard: 40, winery: 45, arch: 20500, statue: 0,
    'district-north': 4000, 'district-south': 7000, 'city-wall': 3500,
    arena: 500, fountain: 15, aqueduct: 8, lighthouse: 300, circus: 1200
  });
});

test('every suggested spot is free grass with a road at its side', () => {
  const city = rich();
  const taken = takenTiles(city);
  const roads = reachableRoads(city);
  for (const kind of KINDS) {
    const { choices } = planOrder(city, kind);
    assert.ok(choices > 1, `${kind}: only ${choices} spot`);
    for (let turn = 0; turn < choices; turn += 1) {
      const { plan } = planOrder(city, kind, turn);
      assert.ok(roads.has(key(plan.access)));
      for (const tile of plan.tiles) {
        assert.ok(!taken.has(key(tile)), `${kind} on taken ${tile}`);
        assert.equal(riverKind(tile[0] + 4, tile[1]), 'grass');
      }
      assert.ok(plan.tiles.some(([x, y]) => Math.abs(x - plan.access[0]) + Math.abs(y - plan.access[1]) === 1));
    }
  }
});

test('asking again gives another spot and comes round in the end', () => {
  const city = createGameState();
  const first = planOrder(city, 'housing', 0);
  assert.notDeepEqual(planOrder(city, 'housing', 1).plan.tiles, first.plan.tiles);
  assert.deepEqual(planOrder(city, 'housing', first.choices), first);
});

test('an order takes the price once and reserves the ground', () => {
  for (const kind of KINDS) {
    const city = rich();
    const { plan } = planOrder(city, kind);
    const { project } = placeOrder(city, plan);
    assert.equal(city.denarii, 50000 - plan.cost);
    assert.equal(city.projects[0], project);
    assert.equal(placeOrder(city, plan).reason, kind === 'arch' ? 'onlyOne' : kind === 'statue' ? 'noStatue' : 'noSpot');
    assert.equal(city.denarii, 50000 - plan.cost);
  }
});

test('a road costs 4 per tile', () => {
  const { plan } = planOrder(createGameState(), 'road');
  assert.equal(plan.cost, plan.tiles.length * 4);
});

test('without the money nothing happens and money never goes negative', () => {
  for (const kind of KINDS) {
    const city = rich();
    const { plan } = planOrder(city, kind);
    city.denarii = ORDER_COSTS[kind] - 1;
    assert.equal(planOrder(city, kind).reason, 'noMoney');
    assert.equal(placeOrder(city, plan).reason, 'noMoney');
    assert.equal(city.denarii, ORDER_COSTS[kind] - 1);
    assert.equal(city.projects.length, 0);
  }
});

test('short of money, the road is shorter instead of refused', () => {
  const city = createGameState();
  city.denarii = 5;
  assert.equal(planOrder(city, 'road').plan.tiles.length, 1);
});

test('with no road there is no spot', () => {
  const city = rich();
  city.roads = [];
  for (const kind of KINDS) assert.equal(planOrder(city, kind).reason, 'noSpot');
});

test('ordering on and on fills the map without overlaps or debt, then says so', () => {
  const city = createGameState();
  for (const kind of ['housing', 'road', 'housing', 'farm', 'road', 'housing']) {
    for (let count = 0; count < 200 && planOrder(city, kind).plan; count += 1) build(city, kind);
    assert.ok(city.denarii >= 0);
  }
  const roads = city.roads.map(({ x, y }) => key([x, y]));
  assert.equal(new Set(roads).size, roads.length);
  assert.equal(reachableRoads(city).size, roads.length);
  const homes = city.residences.map(({ x, y }) => key([x, y]));
  assert.equal(new Set([...homes, ...roads]).size, homes.length + roads.length);
});

test('more builders finish sooner; a finished house takes people in', () => {
  const seconds = (builders) => {
    const city = createGameState();
    const { project } = placeOrder(city, planOrder(city, 'housing').plan);
    let time = 1;
    while (!advanceProject(project, builders, 1)) time += 1;
    return time;
  };
  assert.ok(seconds(3) < seconds(1));
  const city = createGameState();
  const home = build(city, 'housing');
  assert.equal(city.residences.at(-1), home);
  assert.deepEqual([home.residents, home.capacity], [0, 28]);
  assert.equal(city.projects.length, 0);
});

test('a finished road can be walked on; a new farm feeds and employs', () => {
  const city = createGameState();
  const tiles = build(city, 'road');
  const roads = reachableRoads(city);
  assert.ok(tiles.every(({ x, y }) => roads.has(key([x, y]))));

  const farmCity = createGameState();
  const plain = createGameState();
  build(farmCity, 'farm');
  settleCityMonth(farmCity);
  settleCityMonth(plain);
  assert.equal(farmCity.foodStock - plain.foodStock, 160);
  farmCity.population = plain.population = 700;
  assert.ok(immigrationOutlook(farmCity, {}).migration >= immigrationOutlook(plain, {}).migration);
});

test('year-two buildings stand inside the walls, the vegetable farm outside', () => {
  const city = createGameState();
  const inside = ([x, y]) => x > -4 && x < 18 && y > -4 && y < 12;
  for (const kind of ['school', 'bathhouse', 'library', 'well']) {
    const { plan } = planOrder(city, kind);
    assert.ok(plan.tiles.every(inside), `${kind} outside the walls`);
  }
  for (const kind of ['farm', 'vegetable-farm']) {
    const { plan } = planOrder(city, kind);
    assert.ok(plan.tiles.every(([x, y]) => !(x >= -4 && x <= 18 && y >= -4 && y <= 12)),
      `${kind} inside the walls`);
    assert.equal(plan.tiles.length, 16);
  }
  assert.equal(planOrder(city, 'school').plan.tiles.length, 4);
  assert.equal(planOrder(city, 'well').plan.tiles.length, 1);
});

test('a finished school is a staffed public building; a well needs nobody', () => {
  const city = createGameState();
  const school = build(city, 'school');
  assert.deepEqual(
    [school.kind, school.public, school.workersRequired, school.workersAssigned, school.monthlyMaintenance],
    ['school', true, 10, 0, 1]);
  assert.equal(city.built.school, 1);
  const library = build(city, 'library');
  assert.equal(library.workersRequired, 20);
  const well = build(city, 'well');
  assert.deepEqual([well.kind, well.jobs, well.public], ['well', 0, undefined]);
  // Jobs count toward unemployment through workersRequired, once.
  city.population = 1000;
  const plain = createGameState();
  plain.population = 1000;
  assert.ok(immigrationOutlook(city, {}).migration >= immigrationOutlook(plain, {}).migration);
});

test('a vegetable farm feeds at half the wheat rate and employs ten', () => {
  const city = createGameState();
  const plain = createGameState();
  const farm = build(city, 'vegetable-farm');
  assert.deepEqual([farm.kind, farm.jobs], ['vegetable-farm', 10]);
  settleCityMonth(city);
  settleCityMonth(plain);
  assert.equal(city.foodStock - plain.foodStock, 80);
});
