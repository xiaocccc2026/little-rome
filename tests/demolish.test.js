import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { clearingFor, demolish, planDemolish, thingOn } from '../src/demolish.js';
import { isDistrict } from '../src/districts.js';
import { buildingOf, createGameState, populationOf, unemploymentRate } from '../src/game-state.js';
import { adviceFor, currentGoal } from '../src/guidance.js';
import {
  ORDER_KINDS, advanceProject, completeProject, placeOrder, planAt, planOrder, reachableRoads, roadKeysOf, takenTiles
} from '../src/orders.js';
import { CARTS, FIXED_ROUTE_TILES, STROLLERS, cartRoute, routeTiles } from '../src/street-life.js';
import { playCity } from './play-city.mjs';

const build = (city, kind, turn) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  while (!advanceProject(project, 3, 1));
  return completeProject(city, project);
};
const reopened = (city) => restoreCity(serializeCity(city));
// With the poet's statue in store (#56), so it can be ordered like the rest.
const roomy = () => {
  const city = Object.assign(createGameState(), { denarii: 5000 });
  city.visitors.met.poet = 1;
  return city;
};

test('the player may point anywhere the city itself would build', () => {
  const city = createGameState();
  for (const kind of ORDER_KINDS.filter((item) => item !== 'road' && item !== 'aqueduct')) {
    const { choices } = planOrder(city, kind);
    for (let turn = 0; turn < choices; turn += 1) {
      const { plan } = planOrder(city, kind, turn);
      for (const [x, y] of plan.tiles) {
        const chosen = planAt(city, kind, x, y).plan;
        assert.ok(chosen, `${kind} at ${x},${y}`);
        assert.ok(chosen.tiles.some(([a, b]) => a === x && b === y), 'covers the tile pointed at');
      }
      assert.equal(planAt(city, kind, plan.x, plan.y).plan.cost, plan.cost);
    }
  }
});

test('a bad spot says why, and costs nothing', () => {
  const city = createGameState();
  assert.equal(planAt(city, 'housing', 5, 6).reason, 'taken');
  assert.equal(planAt(city, 'housing', 22, 8).reason, 'inside');
  assert.equal(planAt(city, 'school', 22, 8).reason, 'inside');
  assert.equal(planAt(city, 'farm', 13, 1).reason, 'outside');
  assert.equal(planAt(city, 'housing', 15, -2).reason, 'road');
  assert.equal(planAt(city, 'road', 14, 16).reason, 'water');
  city.denarii = 3;
  assert.deepEqual([planAt(city, 'housing', 6, 3).reason, planAt(city, 'housing', 6, 3).cost], ['noMoney', 10]);
  assert.equal(city.projects.length, 0);
});

test('a road runs from the nearest road to the tile, all on free grass', () => {
  const city = createGameState();
  const { plan } = planAt(city, 'road', 13, 1);
  const roads = reachableRoads(city);
  const taken = takenTiles(city);
  assert.ok(roads.has(String(plan.access)));
  assert.deepEqual(plan.tiles.at(-1), [13, 1]);
  assert.equal(plan.cost, plan.tiles.length * 4);
  [plan.access, ...plan.tiles].reduce(([ax, ay], [bx, by]) => {
    assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1);
    assert.ok(!taken.has(`${bx},${by}`));
    return [bx, by];
  });
  const { project } = placeOrder(city, plan);
  completeProject(city, project);
  assert.ok(reachableRoads(city).has('13,1'));
});

test('calling off a site gives all the money back, taking down a finished thing half', () => {
  // Rules of their own: the arena and the aqueduct in tests/landmarks.test.js, the arch in tests/titles.test.js, the theater in tests/theater.test.js, districts in tests/districts.test.js.
  for (const kind of ORDER_KINDS.filter((item) => !['arch', 'arena', 'lighthouse', 'circus', 'aqueduct', 'theater'].includes(item) && !isDistrict(item))) {
    const city = roomy();
    const { project } = placeOrder(city, planOrder(city, kind).plan);
    demolish(city, [thingOn(city, ...project.tiles[0])]);
    assert.equal(city.denarii, 5000, kind);
    assert.equal(city.projects.length, 0);
    const before = city.buildings.length + city.residences.length + city.roads.length;
    const { plan } = planOrder(city, kind);
    const paid = kind === 'road' ? 4 : plan.cost;
    placeOrder(city, plan);
    completeProject(city, city.projects[0]);
    const spent = city.denarii;
    // A road goes one tile at a time, from its far end.
    demolish(city, [thingOn(city, ...plan.tiles.at(-1))]);
    assert.equal(city.denarii, spent + Math.floor(paid / 2), kind);
    if (kind !== 'road') assert.equal(city.buildings.length + city.residences.length + city.roads.length, before);
    assert.deepEqual(reopened(city), city);
  }
});

test('a site finished in the meantime is not called off by mistake', () => {
  const city = roomy();
  const { project } = placeOrder(city, planOrder(city, 'school').plan);
  const site = thingOn(city, project.x, project.y);
  completeProject(city, project);
  const before = serializeCity(city);
  assert.equal(demolish(city, [site]).reason, 'nothing');
  assert.deepEqual(serializeCity(city), before);
});

test('what the city started with stays: public buildings, stores, walls', () => {
  const city = createGameState();
  for (const building of city.buildings) {
    assert.equal(planDemolish(city, [thingOn(city, building.x, building.y)]).reason, 'original', building.kind);
  }
  for (const { x, y } of city.walls) {
    const thing = thingOn(city, x, y);
    assert.equal(thing.type, 'wall');
    assert.equal(demolish(city, [thing]).reason, 'wall');
  }
});

test('every starting road tile is either protected or safe to lose', () => {
  const tiles = createGameState().roads;
  let removed = 0;
  for (const { x, y } of tiles) {
    const city = createGameState();
    const before = reachableRoads(city);
    const homesBefore = city.residences.filter((home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => before.has(`${home.x + dx},${home.y + dy}`))).length;
    if (demolish(city, [{ type: 'road', item: city.roads.find((road) => road.x === x && road.y === y) }]).reason) continue;
    removed += 1;
    const open = reopened(city);
    const roads = roadKeysOf(open);
    // The routes main.js checks when it opens, or the game would not start.
    for (const route of [...STROLLERS.map(({ route }) => route), ...CARTS.map(cartRoute)]) {
      for (const tile of routeTiles(route)) assert.ok(roads.has(String(tile)), `${tile} after ${x},${y}`);
    }
    for (const tile of FIXED_ROUTE_TILES) assert.ok(roads.has(tile));
    const after = reachableRoads(open);
    assert.equal(after.size, roads.size, 'no road is left behind');
    assert.equal(open.residences.filter((home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => after.has(`${home.x + dx},${home.y + dy}`))).length, homesBefore);
  }
  assert.ok(removed < tiles.length);
});

test('a road the player laid can go, unless something stands on the far side', () => {
  const city = roomy();
  const { plan } = planAt(city, 'road', 13, 1);
  completeProject(city, placeOrder(city, plan).project);
  const middle = plan.tiles[Math.floor(plan.tiles.length / 2)];
  assert.equal(planDemolish(city, [thingOn(city, ...middle)]).reason, 'cutsRoad');
  completeProject(city, placeOrder(city, planAt(city, 'housing', 13, 0).plan).project);
  assert.equal(planDemolish(city, [thingOn(city, 13, 1)]).reason, 'cutsHouse');
  demolish(city, [thingOn(city, 13, 0)]);
  assert.equal(planDemolish(city, [thingOn(city, 13, 1)]).reason, undefined);
});

test('people move next door while there is room; only the rest leave', () => {
  const city = createGameState();
  const home = city.residences.find(({ residents }) => residents === 7);
  home.workersRecruited = 5;
  buildingOf(city, 'theater').workersAssigned = 5;
  const plan = demolish(city, [thingOn(city, home.x, home.y)]);
  assert.deepEqual([plan.moving, plan.leaving, city.population], [7, 0, 60]);
  assert.equal(city.residences.reduce((sum, { workersRecruited }) => sum + workersRecruited, 0), 5);

  city.residences.forEach((item) => { item.residents = item.capacity; });
  city.population = populationOf(city);
  const full = city.population;
  const worker = city.residences.find(({ workersRecruited }) => workersRecruited > 0);
  const lost = worker.workersRecruited;
  const second = demolish(city, [thingOn(city, worker.x, worker.y)]);
  assert.deepEqual([second.moving, second.leaving], [0, 28]);
  assert.equal(city.population, full - 28);
  assert.equal(city.population, populationOf(city));
  assert.equal(buildingOf(city, 'theater').workersAssigned, 5 - lost);
});

test('a school that goes takes its jobs along and frees its staff', () => {
  const city = roomy();
  const school = build(city, 'school');
  const home = city.residences.find(({ residents }) => residents > 0);
  home.residents = 20;
  school.workersAssigned = 10;
  home.workersRecruited = 10;
  city.population = 900;
  const withSchool = unemploymentRate(city);
  assert.equal(demolish(city, [thingOn(city, school.x, school.y)]).jobs, 10);
  city.population = 900;
  assert.ok(unemploymentRate(city) > withSchool);
  assert.equal(home.workersRecruited, 0);
  assert.equal(city.built.school, 0);
});

test('a full old city: the advisor says which houses to clear, and the school gets built', () => {
  const city = createGameState();
  for (let count = 0; count < 20; count += 1) build(city, 'housing');
  assert.equal(planOrder(city, 'school').reason, 'noSpot');
  const fewest = clearingFor(city, 'school');
  const { reason, tiles } = planDemolish(city, fewest);
  assert.equal(reason, undefined);
  let asked = null;
  let done = null;
  const { seen } = playCity({
    city, years: 3,
    onDay: (now, day) => {
      if (asked === null && currentGoal(now)?.order === 'school' && day % 15 === 0) asked = day;
      if (done === null && now.built.school > 0) done = day;
    }
  });
  assert.deepEqual(seen.unbuildableAdvice, []);
  assert.ok(done !== null && (asked === null || done - asked <= 60), `school asked on day ${asked}, built on ${done}`);
  assert.ok(seen.maxUnemployment <= 0.2, `unemployment peaked at ${seen.maxUnemployment}`);
  assert.ok(tiles.length > 0);
});

test('the advisor looks for room again only when the city changed', () => {
  const { city } = playCity();
  const time = (work) => { const start = performance.now(); work(); return performance.now() - start; };
  const first = adviceFor(city);
  const again = Math.min(...Array.from({ length: 5 }, () => time(() => assert.deepEqual(adviceFor(city), first))));
  assert.ok(again < 10, `the second look took ${again.toFixed(1)} ms`);
  build(city, 'well');
  const { order, turn } = adviceFor(city);
  if (order) assert.ok(planOrder(city, order, turn ?? 0).plan, 'fresh after a change');
});

test('a farm ordered in v0.2.57, which kept no access, can be taken down; the first one cannot', () => {
  const city = roomy();
  const farm = build(city, 'farm');
  delete farm.access;
  const saved = reopened(city);
  const [first, ordered] = saved.buildings.filter(({ kind }) => kind === 'wheat-farm');
  assert.equal(planDemolish(saved, [{ type: 'building', item: first }]).reason, 'original');
  const before = saved.denarii;
  demolish(saved, [{ type: 'building', item: ordered }]);
  assert.equal(saved.denarii, before + 20);
  assert.ok(!saved.buildings.includes(ordered));
  assert.equal(saved.built.farm, 0);
});
