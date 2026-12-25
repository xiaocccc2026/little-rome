// Taking the last order back (#129, src/undo.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { planDemolish, thingOn } from '../src/demolish.js';
import { createGameState, populationOf } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { moveBuilding, planMove } from '../src/move.js';
import { advanceProject, completeProject, orderChoices, placeOrder, planOrder } from '../src/orders.js';
import { UNDO_DAYS, createUndo } from '../src/undo.js';

const rich = () => Object.assign(createGameState(), { denarii: 9000 });
const order = (city, undo, kind, turn = 0) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  undo.noteOrder(project);
  return project;
};
const build = (city, kind, turn = 0) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  while (!advanceProject(project, 3, 1, city));
  return completeProject(city, project);
};
const sum = (list, field) => list.reduce((total, item) => total + (item[field] ?? 0), 0);
const isSound = (city) => {
  assert.equal(city.population, populationOf(city));
  assert.equal(sum(city.residences, 'workersRecruited'), sum(city.buildings, 'workersAssigned'));
  assert.ok(city.residences.every(({ residents, capacity, workersRecruited }) => residents >= 0 && residents <= capacity
    && workersRecruited >= 0 && workersRecruited <= residents));
  restoreCity(serializeCity(city));
};

test('nothing to take back at first', () => {
  const undo = createUndo(createGameState());
  assert.equal(undo.available(), null);
  assert.equal(undo.undo(), null);
});

test('an order comes back for all its money until the site is finished', () => {
  const city = rich();
  city.stock.marble = 60;
  const undo = createUndo(city);
  for (const kind of ['road', 'housing', 'school', 'arch', 'city-wall'].filter((item) => planOrder(city, item).plan)) {
    const before = serializeCity(city);
    const project = order(city, undo, kind);
    advanceProject(project, 3, 1, city);
    const { params } = undo.available();
    assert.equal(params.refund, project.cost, kind);
    const done = undo.undo();
    assert.deepEqual([done.kind, done.tiles], ['order', project.tiles]);
    before.harbour.orders.marble.on = city.harbour.orders.marble.on;
    assert.deepEqual(serializeCity(city), before, kind);
    assert.equal(undo.available(), null, 'only once');
  }
  const project = order(city, undo, 'housing');
  while (!advanceProject(project, 3, 1, city));
  completeProject(city, project);
  assert.equal(undo.available(), null);
  assert.equal(undo.undo(), null);
});

test('an arena gives back all while nobody has begun, half after that', () => {
  const city = rich();
  const undo = createUndo(city);
  const money = city.denarii;
  city.residences = city.residences.slice(0, 9); // room for it
  const first = order(city, undo, 'arena');
  assert.equal(undo.available().params.refund, first.cost);
  undo.undo();
  assert.equal(city.denarii, money);
  const second = order(city, undo, 'arena');
  second.progress = 1;
  assert.equal(undo.available().params.refund, Math.floor(second.cost / 2));
  undo.undo();
  assert.equal(city.denarii, money - second.cost + Math.floor(second.cost / 2));
});

test('every thing that can be taken down comes back just as it was', () => {
  const city = rich();
  city.visitors.met.poet = 1;
  ['school', 'fountain', 'farm', 'statue', 'workshop'].forEach((kind) => build(city, kind));
  Object.assign(city.buildings.at(-1), { raw: 5, made: 5 });
  city.aqueducts.push({ x: city.spring[0], y: city.spring[1] + 1, wet: true });
  city.built.aqueduct = 1;
  placeOrder(city, planOrder(city, 'well').plan);
  const undo = createUndo(city);
  const things = [
    ...city.residences.map((item) => ({ type: 'house', item })), ...city.buildings.map((item) => ({ type: 'building', item })),
    ...city.roads.map((item) => ({ type: 'road', item })), ...city.aqueducts.map((item) => ({ type: 'aqueduct', item })),
    ...city.projects.map((item) => ({ type: 'site', item }))
  ].filter((thing) => !planDemolish(city, [thing]).reason);
  const seen = new Set();
  for (const thing of things) {
    const before = serializeCity(city);
    const plan = undo.demolish([thing]);
    assert.ok(plan.refund >= 0);
    const { kind, params, reason } = undo.available();
    assert.deepEqual([kind, params.refund, reason], ['demolish', plan.refund, undefined], `${thing.type} ${thing.item.x},${thing.item.y}`);
    assert.deepEqual(undo.undo().tiles.map(String).sort(), plan.tiles.map(String).sort());
    assert.deepEqual(serializeCity(city), before, `${thing.type} ${thing.item.kind ?? ''}`);
    seen.add(thing.type);
  }
  assert.deepEqual([...seen].sort(), ['aqueduct', 'building', 'house', 'road', 'site']);
});

test('a gone building gives up its place in the count, and gets it back', () => {
  const city = rich();
  const undo = createUndo(city);
  const school = build(city, 'school');
  const home = city.residences[0];
  school.workersAssigned = 3;
  home.workersRecruited = 3;
  undo.demolish([thingOn(city, school.x, school.y)]);
  assert.equal(city.built.school, 0);
  undo.undo();
  assert.equal(city.built.school, 1);
  assert.equal(school.workersAssigned, 0, 'recruits again');
  isSound(city);
});

test('several houses: whoever can comes back, and nobody twice', () => {
  const city = rich();
  const undo = createUndo(city);
  const temple = city.buildings.find(({ kind }) => kind === 'temple');
  const lived = city.residences.filter(({ residents }) => residents > 0);
  temple.workersAssigned = 2;
  lived[0].workersRecruited = 2;
  const people = city.population;
  const things = lived.slice(0, 3).map((item) => ({ type: 'house', item }));
  undo.demolish(things);
  isSound(city);
  // Someone moves out meanwhile, and others find work.
  const taker = city.residences.find(({ residents }) => residents > 21);
  taker.residents = 2;
  taker.workersRecruited = Math.min(taker.workersRecruited, 2);
  temple.workersAssigned = sum(city.residences, 'workersRecruited');
  city.population = populationOf(city);
  assert.ok(undo.undo().tiles.length === 3);
  isSound(city);
  assert.ok(city.population <= people);
  assert.ok(things.every(({ item }) => city.residences.includes(item)));
});

test('it says why when the ground or the money is gone, and waits', () => {
  const city = rich();
  const undo = createUndo(city);
  const school = build(city, 'school');
  const { refund, tiles } = undo.demolish([{ type: 'building', item: school }]);
  city.denarii = refund - 1;
  const before = serializeCity(city);
  assert.equal(undo.undo().reason, 'noMoney');
  assert.deepEqual(serializeCity(city), before);
  city.denarii = refund;
  const [x, y] = tiles[0];
  city.residences.push({ x, y, residents: 0, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 });
  assert.equal(undo.undo().reason, 'taken');
  city.residences.pop();
  assert.equal(undo.undo().kind, 'demolish');
  assert.equal(city.denarii, 0);
});

test('a month later it is too late, and another city starts afresh', () => {
  const city = rich();
  const undo = createUndo(city);
  undo.demolish([{ type: 'house', item: city.residences.at(-1) }]);
  city.gameDay += UNDO_DAYS;
  assert.ok(undo.available());
  city.gameDay += 1;
  assert.equal(undo.available(), null);
  order(city, undo, 'housing');
  assert.ok(undo.available());
  undo.clear();
  assert.equal(undo.available(), null);
});

test('what could not be taken down leaves the last order as it was', () => {
  const city = rich();
  const undo = createUndo(city);
  order(city, undo, 'housing');
  assert.equal(undo.demolish([thingOn(city, 19, 9)]).reason, 'toRome');
  assert.equal(undo.available().kind, 'order');
});

test('a move goes back for the whole fee, if the old ground is free', () => {
  const city = rich();
  const undo = createUndo(city);
  const school = build(city, 'school');
  const before = serializeCity(city);
  const spot = orderChoices(city, 'school')[0];
  const moved = moveBuilding(city, planMove(city, school, spot.x, spot.y).plan);
  undo.noteMove(moved);
  const [x, y] = moved.oldTiles.find((tile) => !moved.tiles.map(String).includes(String(tile)));
  city.residences.push({ x, y, residents: 0, capacity: 28, level: 0, workersRecruited: 0, buildersAssigned: 0 });
  assert.equal(undo.undo().reason, 'taken');
  city.residences.pop();
  school.fire = { day: 1, until: 5 };
  assert.equal(undo.available().reason, 'fire');
  delete school.fire;
  const done = undo.undo();
  assert.deepEqual([done.kind, done.tiles, done.oldTiles, done.params.refund], ['move', moved.oldTiles, moved.tiles, moved.cost]);
  assert.deepEqual(serializeCity(city), before);
});

test('every reason has words', () => {
  for (const reason of ['taken', 'noMoney', 'noMarble', 'fire']) {
    for (const words of Object.values(translations)) assert.ok(words[`undoNot_${reason}`], reason);
  }
});
