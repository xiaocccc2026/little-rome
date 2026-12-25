// Moving a building for a fee (#129, src/move.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { translations } from '../src/i18n.js';
import { createGameState, populationOf } from '../src/game-state.js';
import { moveBuilding, moveCost, moveLine, movePreview, pickForMove, planMove, tapForMove, tilesOf } from '../src/move.js';
import {
  ORDER_COSTS, advanceProject, completeProject, orderChoices, placeOrder, planAt, planOrder, takenTiles, updateWater
} from '../src/orders.js';

const rich = () => Object.assign(createGameState(), { denarii: 9000 });
const build = (city, kind, turn = 0) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  while (!advanceProject(project, 3, 1, city));
  return completeProject(city, project);
};
// Somewhere else that shares no tile with where it stands.
const elsewhere = (city, building, kind) => {
  const own = tilesOf(building).map(String);
  const spot = orderChoices(city, kind).find(({ tiles }) => !tiles.some((tile) => own.includes(String(tile))));
  return planMove(city, building, spot.x, spot.y).plan;
};

test('a move costs a quarter of the building, at least five', () => {
  const city = rich();
  assert.equal(moveCost(build(city, 'school')), Math.floor(ORDER_COSTS.school / 4));
  assert.equal(moveCost(city.residences[0]), 5);
  assert.equal(moveCost({ kind: 'arena' }), Math.floor(ORDER_COSTS.arena * 3 / 4));
  assert.equal(moveCost({ kind: 'statue' }), 5);
});

test('a public building moves with its staff, and nothing else changes', () => {
  const city = rich();
  const school = build(city, 'school');
  school.workersAssigned = 3;
  city.residences[0].workersRecruited = 3;
  const before = JSON.parse(JSON.stringify(city));
  const oldTiles = tilesOf(school);
  const plan = elsewhere(city, school, 'school');
  const done = moveBuilding(city, plan);
  assert.deepEqual([school.x, school.y, school.access], [plan.x, plan.y, plan.access]);
  assert.deepEqual([done.oldTiles, done.tiles, done.cost], [oldTiles, plan.tiles, moveCost(school)]);
  assert.equal(city.denarii, before.denarii - plan.cost);
  assert.equal(school.workersAssigned, 3);
  for (const key of ['built', 'roads', 'residences', 'population', 'projects', 'stock']) assert.deepEqual(city[key], before[key], key);
  const taken = takenTiles(city);
  assert.ok(plan.tiles.every((tile) => taken.has(String(tile))));
  assert.ok(planAt(city, 'school', oldTiles[0][0], oldTiles[0][1]).reason !== 'taken', 'the old ground is free');
});

test('a house moves with the people in it', () => {
  const city = rich();
  const home = city.residences.find(({ residents }) => residents > 0);
  const { residents, level } = home;
  const { x, y } = planOrder(city, 'housing').plan;
  assert.ok(moveBuilding(city, planMove(city, home, x, y).plan).building);
  assert.deepEqual([home.x, home.y, home.residents, home.level, 'access' in home], [x, y, residents, level, false]);
  assert.equal(city.population, populationOf(city));
  assert.deepEqual(restoreCity(serializeCity(city)).residences, city.residences);
});

test('what a workshop holds and the carts to and from it go along', () => {
  const city = rich();
  const press = build(city, 'oil-press');
  Object.assign(press, { raw: 5, batch: 3, made: 5 });
  const other = city.buildings.find(({ kind }) => kind === 'workshop');
  const at = ({ kind, x, y }) => ({ kind, x, y });
  const warehouse = at(city.buildings.find(({ kind }) => kind === 'warehouse'));
  city.deliveries.push(
    { good: 'olives', amount: 5, from: { kind: 'olive-farm', x: -9, y: 20 }, to: at(press), days: 4, left: 2 },
    { good: 'oil', amount: 5, from: at(press), to: warehouse, days: 4, left: 2 },
    { good: 'clay', amount: 5, from: { kind: 'clay-pit', x: press.x, y: press.y }, to: at(other), days: 4, left: 2 });
  assert.ok(moveBuilding(city, elsewhere(city, press, 'oil-press')).building);
  assert.deepEqual([press.raw, press.batch, press.made], [5, 3, 5]);
  assert.deepEqual(city.deliveries[0].to, at(press));
  assert.deepEqual([city.deliveries[1].from, city.deliveries[1].to], [at(press), warehouse]);
  assert.deepEqual(city.deliveries[2].to, at(other));
  assert.notDeepEqual([city.deliveries[2].from.x, city.deliveries[2].from.y], [press.x, press.y], 'another kind is left alone');
  const again = restoreCity(serializeCity(city));
  assert.deepEqual([again.buildings, again.deliveries], [city.buildings, city.deliveries]);
});

test('it may shift onto part of its own old place, but not onto anything else', () => {
  const city = rich();
  const school = build(city, 'school');
  const own = tilesOf(school).map(String);
  const shifts = [];
  for (let x = school.x - 4; x <= school.x + 3; x += 1) {
    for (let y = school.y - 4; y <= school.y + 3; y += 1) {
      const { plan } = planMove(city, school, x, y);
      if (plan && plan.tiles.some((tile) => own.includes(String(tile)))) shifts.push(plan);
    }
  }
  assert.ok(shifts.length > 0, 'some shift is possible');
  assert.ok(moveBuilding(city, shifts[0]).building);
  const home = city.residences[0];
  assert.equal(planMove(city, city.residences[1], home.x, home.y).reason, 'taken');
  assert.equal(planMove(city, home, home.x, home.y).reason, 'same');
  assert.equal(planMove(city, home, 22, 8).reason, 'inside');
});

test('the only arena, statue or field may still move', () => {
  const city = Object.assign(rich(), { scenario: 'port' }); // ground for one field
  city.buildings = city.buildings.filter(({ kind }) => kind !== 'wheat-farm');
  city.visitors.met.poet = 1;
  city.residences = city.residences.slice(0, 9); // room for the arena
  for (const kind of ['arena', 'statue', 'farm']) {
    const building = build(city, kind);
    const spots = Array.from({ length: 48 * 38 }, (_, index) => [index % 38 - 10, Math.floor(index / 38) - 18]);
    assert.ok(spots.some(([x, y]) => planMove(city, building, x, y).plan), kind);
    assert.ok(planOrder(city, kind).reason, `no second ${kind}`);
  }
});

test('what the city started with, the arch, sites and burning things stay', () => {
  const city = rich();
  for (const building of city.buildings) assert.equal(planMove(city, building, 6, 3).reason, 'original', building.kind);
  city.buildings.push({ kind: 'arch', x: 6, y: 3, access: [5, 3], jobs: 0 });
  assert.equal(planMove(city, city.buildings.at(-1), 6, 3).reason, 'forever');
  const home = city.residences[0];
  home.fire = { day: 1, until: 9 };
  assert.equal(planMove(city, home, 6, 3).reason, 'fire');
  const { project } = placeOrder(city, planOrder(city, 'road').plan);
  assert.equal(pickForMove(city, { type: 'site', item: project }).reason, 'fixed');
  assert.equal(pickForMove(city, { type: 'road', item: city.roads[0] }).reason, 'fixed');
  assert.equal(planMove(city, { residents: 1, x: 6, y: 3 }, 6, 3).reason, 'nothing');
});

test('too little money, or ground taken since the preview, changes nothing', () => {
  const city = rich();
  const school = build(city, 'school');
  const plan = elsewhere(city, school, 'school');
  city.denarii = plan.cost - 1;
  const before = serializeCity(city);
  assert.deepEqual([planMove(city, school, plan.x, plan.y).reason, planMove(city, school, plan.x, plan.y).cost], ['noMoney', plan.cost]);
  assert.equal(moveBuilding(city, plan).reason, 'noMoney');
  assert.deepEqual(serializeCity(city), before);
  city.denarii = 1000;
  city.residences.push({ x: plan.x, y: plan.y, residents: 0, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 });
  assert.equal(moveBuilding(city, plan).reason, 'taken');
  assert.equal(city.denarii, 1000);
});

test('a fountain has water only where it stands now', () => {
  const city = rich();
  const fountain = build(city, 'fountain');
  const { x, y } = orderChoices(city, 'fountain').find((plan) => Math.abs(plan.x - fountain.x) > 1);
  // Water right beside the place it stands on.
  city.spring = [fountain.x, fountain.y - 1];
  updateWater(city);
  assert.ok(fountain.wet);
  moveBuilding(city, planMove(city, fountain, x, y).plan);
  assert.ok(!fountain.wet);
});

test('the bar: first the building, then the ground', () => {
  const city = rich();
  const helpers = { t: (key) => translations.en[key], fill: (key, params) => translations.en[key].replace(/\{(\w+)\}/g, (_, name) => params[name]), nameOf: () => 'Home' };
  const line = (order) => moveLine(order, helpers);
  const home = city.residences[0];
  let order = pickForMove(city, null);
  assert.equal(line(order), translations.en.movePick);
  assert.equal(movePreview(order), null);
  order = tapForMove(city, order, { x: 3, y: 9 }, null);
  assert.equal(order.reason, 'original');
  assert.equal(line(order), translations.en.moveNot_original);
  order = tapForMove(city, order, { x: home.x, y: home.y }, null);
  assert.deepEqual([order.building, order.type, movePreview(order).tiles], [home, 'house', [[home.x, home.y]]]);
  assert.deepEqual(pickForMove(city, home), order, 'the house itself will do');
  assert.match(line(order), /5 denarii/);
  order = tapForMove(city, order, { x: 5, y: 6 }, null);
  assert.deepEqual([order.reason, movePreview(order).refused], ['taken', true]);
  assert.match(line(order), /^Home · /);
  const { x, y } = planOrder(city, 'housing').plan;
  order = tapForMove(city, order, { x, y }, null);
  assert.equal(movePreview(order), order.plan);
  assert.match(line(order), /Move Home here/);
  for (const reason of ['taken', 'road', 'inside', 'outside', 'water', 'shore', 'wallLine', 'noMoney']) {
    assert.doesNotMatch(line({ move: true, building: home, type: 'house', reason, cost: 5 }), /undefined/, reason);
  }
});
