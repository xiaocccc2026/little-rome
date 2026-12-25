import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_LIMIT, canDraw, draw, isBlueprint, keepFitting, orderBlueprint, pieceAt, readBlueprint, sumUp } from '../src/blueprint.js';
import { createGameState } from '../src/game-state.js';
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
