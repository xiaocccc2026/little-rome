import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_LIMIT, canDraw, draw, isBlueprint, keepFitting, orderBlueprint, pieceAt, readBlueprint, sumUp } from '../src/blueprint.js';
import { createGameState } from '../src/game-state.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { createUndo } from '../src/undo.js';
import { ORDER_COSTS, completeProject, openGround, orderChoices, placeOrder, planAt } from '../src/orders.js';

const rich = (denarii = 5000) => Object.assign(createGameState(), { denarii });
// Draw as many as asked on spots the city itself would offer.
function drawn(city, kinds) {
  return kinds.reduce((pieces, kind) => {
    for (const { x, y } of orderChoices(city, kind)) {
      const next = draw(city, pieces, kind, x, y);
      if (next.pieces) return next.pieces;
    }
    throw new Error(`no room for ${kind}`);
  }, []);
}
// A street into open ground, and a house only that street can reach.
function streetAndHouse(city) {
  const reachable = new Set(orderChoices(city, 'housing').map(({ x, y }) => `${x},${y}`));
  for (const key of openGround(city)) {
    const [x, y] = key.split(',').map(Number);
    const street = draw(city, [], 'road', x, y);
    if (!street.pieces || street.plan.tiles.length < 3) continue;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (reachable.has(`${a},${b}`)) continue;
      const house = draw(city, street.pieces, 'housing', a, b);
      if (house.pieces) return house.pieces;
    }
  }
  throw new Error('no such place');
}

test('drawing costs nothing and leaves the city as it was', () => {
  const city = rich();
  const before = JSON.stringify(city);
  const pieces = drawn(city, ['housing', 'housing', 'school', 'well', 'farm']);
  sumUp(city, pieces);
  readBlueprint(city, pieces);
  assert.equal(JSON.stringify(city), before);
  assert.equal(pieces.length, 5);
});

test('nothing is drawn on top of what was drawn before', () => {
  const city = rich();
  const pieces = drawn(city, ['school']);
  const { x, y } = pieces[0];
  assert.equal(draw(city, pieces, 'housing', x, y).reason, 'taken');
  assert.equal(pieceAt(city, pieces, x, y), 0);
  assert.equal(pieceAt(city, pieces, 19, 9), -1);
});

test('the total is what ordering one by one costs', () => {
  const city = rich();
  const pieces = drawn(city, ['school', 'housing', 'well', 'clinic', 'housing']);
  const { cost, payable, blocked, count } = sumUp(city, pieces);
  assert.deepEqual([payable, blocked, count], [5, 0, 5]);
  assert.equal(cost, ORDER_COSTS.school + ORDER_COSTS.clinic + ORDER_COSTS.well + 2 * ORDER_COSTS.housing);
  const { projects, left, dropped } = orderBlueprint(city, pieces);
  assert.deepEqual([projects.length, left.length, dropped.length], [5, 0, 0]);
  assert.equal(city.denarii, 5000 - cost);
});

test('a house may be drawn beside a drawn street, and waits until the street is there', () => {
  const city = rich();
  const pieces = streetAndHouse(city);
  assert.ok(planAt(city, 'housing', pieces[1].x, pieces[1].y).reason, 'without the street there is no way in');
  const first = orderBlueprint(city, pieces);
  assert.deepEqual(first.projects.map(({ kind }) => kind), ['road']);
  assert.deepEqual(first.left, [pieces[1]]);
  assert.deepEqual(first.waiting, [pieces[1]], 'waiting for its street, not for money');
  assert.equal(first.dropped.length, 0);
  assert.equal(readBlueprint(city, first.left)[0].reason, undefined); // still fine while the street is being laid
  assert.deepEqual(orderBlueprint(city, first.left).left, first.left);
  completeProject(city, first.projects[0]);
  const second = orderBlueprint(city, first.left);
  assert.deepEqual(second.projects.map(({ kind }) => kind), ['housing']);
  assert.deepEqual([second.left, second.dropped], [[], []]);
});

test('when the money runs out the rest stays on paper, in its order', () => {
  const city = rich();
  const pieces = drawn(city, ['housing', 'school', 'housing']);
  city.denarii = ORDER_COSTS.housing + 1;
  assert.equal(sumUp(city, pieces).payable, 1);
  const { projects, left, stopped } = orderBlueprint(city, pieces);
  assert.equal(projects.length, 1);
  assert.equal(stopped, 'noMoney');
  assert.deepEqual(left, pieces.slice(1));
  assert.equal(city.denarii, 1);
});

test('what no longer fits is said and dropped, the others are built', () => {
  const city = rich();
  const pieces = drawn(city, ['housing', 'well']);
  placeOrder(city, planAt(city, 'housing', pieces[0].x, pieces[0].y).plan); // the player built there meanwhile
  assert.equal(sumUp(city, pieces).blocked, 1);
  assert.deepEqual(keepFitting(city, pieces), [pieces[1]]);
  const { projects, dropped } = orderBlueprint(city, pieces);
  assert.deepEqual(dropped, [{ piece: pieces[0], reason: 'taken' }]);
  assert.deepEqual(projects.map(({ kind }) => kind), ['well']);
});

test('districts, the arch, the arena, the gift and aqueducts are not drawn', () => {
  const city = rich();
  for (const kind of ['arch', 'arena', 'statue', 'district-north', 'city-wall', 'aqueduct', 'nonsense']) {
    assert.equal(canDraw(kind), false, kind);
    assert.equal(draw(city, [], kind, 5, 5).reason, 'notDrawn');
  }
  assert.ok(['road', 'housing', 'farm', 'school', 'clay-pit'].every(canDraw));
});

test('the paper holds sixty, comes back from a save, and nonsense is refused', () => {
  const city = rich(1e6);
  const pieces = streetAndHouse(city);
  assert.ok(isBlueprint(JSON.parse(JSON.stringify(pieces))));
  assert.ok(isBlueprint([]));
  const full = Array.from({ length: BLUEPRINT_LIMIT }, () => pieces[1]);
  assert.equal(draw(city, full, 'housing', 0, 0).reason, 'fullPaper');
  for (const bad of [null, {}, [null], [{ kind: 'arch', x: 1, y: 1 }], [{ kind: 'housing', x: 1.5, y: 1 }], [{ kind: 'road', x: 1, y: 1 }],
    [{ kind: 'road', x: 1, y: 1, tiles: [[1]] }], [...full, pieces[1]]]) assert.equal(isBlueprint(bad), false);
});

// --- Wired into the city (#156): the save, the waiting street, undo.


// Draw one of a kind wherever it fits, beside drawn streets too.
function drawAnywhere(city, pieces, kind) {
  for (let x = -8; x <= 24; x += 1) {
    for (let y = -6; y <= 24; y += 1) {
      const next = draw(city, pieces, kind, x, y);
      if (next.pieces) return next.pieces;
    }
  }
  throw new Error(`no room for ${kind}`);
}

test('planning changes neither money, people, workers nor the date', () => {
  const city = rich();
  const before = {
    denarii: city.denarii, population: city.population, gameDay: city.gameDay,
    workers: city.residences.reduce((sum, home) => sum + home.workersRecruited, 0)
      + city.buildings.reduce((sum, building) => sum + (building.workersAssigned ?? 0), 0)
  };
  let pieces = streetAndHouse(city);
  pieces = drawAnywhere(city, pieces, 'well');
  sumUp(city, pieces);
  assert.deepEqual({
    denarii: city.denarii, population: city.population, gameDay: city.gameDay,
    workers: city.residences.reduce((sum, home) => sum + home.workersRecruited, 0)
      + city.buildings.reduce((sum, building) => sum + (building.workersAssigned ?? 0), 0)
  }, before);
});

test('a street, three houses and a well all get built from one order', () => {
  const city = rich();
  let pieces = streetAndHouse(city); // the street, and a house only it reaches
  pieces = drawAnywhere(city, pieces, 'housing');
  pieces = drawAnywhere(city, pieces, 'housing');
  pieces = drawAnywhere(city, pieces, 'well');
  assert.deepEqual(pieces.map(({ kind }) => kind), ['road', 'housing', 'housing', 'housing', 'well']);
  const first = orderBlueprint(city, pieces);
  const street = first.projects.find(({ kind }) => kind === 'road');
  assert.ok(street, 'the street is ordered first');
  assert.ok(first.left.length >= 1, 'the house by the new street waits');
  completeProject(city, street); // the street is finished: order again
  const second = orderBlueprint(city, first.left);
  assert.deepEqual([second.left, second.dropped], [[], []]);
  assert.equal(first.projects.length + second.projects.length, 5);
  assert.equal(city.projects.length, 4, 'four sites stand, the street is done');
});

test('the blueprint saves, an old save has none, nonsense is refused', () => {
  const city = rich();
  city.blueprint = streetAndHouse(city);
  const restored = restoreCity(serializeCity(city));
  assert.deepEqual(restored.blueprint, city.blueprint);
  const old = serializeCity(city);
  delete old.blueprint; // before #156
  assert.deepEqual(restoreCity(old).blueprint, []);
  for (const bad of [[{ kind: 'arch', x: 1, y: 1 }], [{ kind: 'housing', x: 'a', y: 1 }],
    Array.from({ length: BLUEPRINT_LIMIT + 1 }, () => ({ kind: 'housing', x: 1, y: 1 }))]) {
    assert.throws(() => restoreCity({ ...serializeCity(city), blueprint: bad }), /blueprint/);
  }
});

test('on loading, what no longer fits is dropped and the rest stays', () => {
  const city = rich();
  const pieces = drawn(city, ['housing', 'well']);
  city.blueprint = pieces;
  placeOrder(city, planAt(city, 'housing', pieces[0].x, pieces[0].y).plan); // built there meanwhile
  assert.deepEqual(restoreCity(serializeCity(city)).blueprint, [pieces[1]]);
});

test('ordering all at once is taken back all at once', () => {
  const city = rich();
  const money = city.denarii;
  const pieces = drawn(city, ['housing', 'school', 'well']);
  const { projects } = orderBlueprint(city, pieces);
  const undo = createUndo(city);
  undo.noteOrders(projects);
  assert.deepEqual([undo.available().params.count, undo.available().params.refund],
    [3, sumUp(rich(), pieces).cost]);
  const done = undo.undo();
  assert.equal(done.params.count, 3);
  assert.equal(city.projects.length, 0);
  assert.equal(city.denarii, money);
  assert.equal(undo.available(), null);
});

test('what waited for its street joins the same taking-back', () => {
  const city = rich();
  const pieces = streetAndHouse(city);
  const undo = createUndo(city);
  const first = orderBlueprint(city, pieces);
  undo.noteOrders(first.projects);
  completeProject(city, first.projects[0]); // the street
  const second = orderBlueprint(city, first.left);
  undo.addOrders(second.projects);
  const money = city.denarii;
  const done = undo.undo();
  assert.equal(done.params.count, 1, 'only the house is still a site');
  assert.equal(city.projects.length, 0);
  assert.equal(city.denarii, money + ORDER_COSTS.housing);
  assert.ok(city.roads.some(({ x, y }) => pieces[0].tiles.some(([a, b]) => a === x && b === y)), 'the street stays');
});
