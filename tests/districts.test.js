import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { demolish, thingOn } from '../src/demolish.js';
import { DISTRICTS, DISTRICT_KINDS, GROWTH, areasOf, gainOf, inside, newWalls } from '../src/districts.js';
import { createGameState } from '../src/game-state.js';
import { arrivalRate } from '../src/events.js';
import { welcome } from '../src/city-rating.js';
import { translations } from '../src/i18n.js';
import { riverKind } from '../src/pixel-art.js';
import {
  ORDER_COSTS, advanceProject, completeProject, isInsideWalls, orderChoices, placeOrder, planAt, planOrder, reachableRoads, takenTiles
} from '../src/orders.js';
import { playCity } from './play-city.mjs';

const reopened = (city) => restoreCity(serializeCity(city));
const rich = () => Object.assign(createGameState(), { denarii: 50000 });
const open = (city, kind) => {
  const { project } = placeOrder(city, planOrder(city, kind).plan);
  while (!advanceProject(project, 3, 1));
  completeProject(city, project);
  return city;
};
const both = () => open(open(rich(), 'district-north'), 'district-south');
const line = (x, from, to) => Array.from({ length: from - to + 1 }, (_, i) => [x, from - i]);
const key = ([x, y]) => `${x},${y}`;

test('a district costs its price once and gives the tiles it promises', () => {
  const city = rich();
  for (const kind of GROWTH) {
    const tiles = () => {
      let count = 0;
      for (let x = -30; x <= 40; x += 1) for (let y = -30; y <= 50; y += 1) if (areasOf(city).some((box) => inside(box, x, y))) count += 1;
      return count;
    };
    const [before, money] = [tiles(), city.denarii];
    open(city, kind);
    assert.equal(tiles() - before, gainOf(kind), kind);
    assert.equal(money - city.denarii, ORDER_COSTS[kind]);
    assert.equal(planOrder(city, kind).reason, 'onlyOne');
  }
  assert.ok(gainOf('district-north') >= 150);
});

test('the ground is reserved while the wall goes up, and calling it off gives the money back', () => {
  const city = rich();
  const { project } = placeOrder(city, planOrder(city, 'district-north').plan);
  assert.ok(takenTiles(city).has('0,-10'));
  assert.equal(planOrder(city, 'district-north').reason, 'onlyOne');
  assert.equal(city.walls.some(({ y }) => y === -12), false);
  demolish(city, [thingOn(city, ...project.tiles[0])]);
  assert.equal(city.denarii, 50000);
  assert.equal(city.projects.length, 0);
  assert.ok(planOrder(city, 'district-north').plan);
});

test('the far bank waits for the north, and short money is said first by its price', () => {
  const city = rich();
  assert.equal(planOrder(city, 'district-south').reason, 'needsNorth');
  city.denarii = ORDER_COSTS['district-north'] - 1;
  assert.equal(planOrder(city, 'district-north').reason, 'noMoney');
  assert.equal(city.projects.length, 0);
});

test('the old north wall goes, the rings are closed, and every street can be reached', () => {
  const city = both();
  assert.equal(city.walls.some(({ x, y }) => y === -4 && x > -4 && x < 18), false);
  const standing = new Set(city.walls.map(({ x, y }) => key([x, y])));
  assert.equal(standing.size, city.walls.length, 'no wall twice');
  for (const kind of GROWTH) {
    for (const { x, y } of newWalls(kind)) assert.ok(standing.has(key([x, y])));
    assert.equal(newWalls(kind).filter((wall) => wall.kind === 'wall-gate-y').length, 1);
  }
  const reached = reachableRoads(city);
  for (const { x, y } of city.roads) assert.ok(reached.has(key([x, y])), `street ${x},${y}`);
  for (const kind of GROWTH) {
    for (const tile of DISTRICTS[kind].street) assert.ok(reached.has(key(tile)));
  }
});

test('more room for schools; farms stay outside; the river is never built on', () => {
  const before = orderChoices(rich(), 'school').length;
  const city = both();
  assert.ok(orderChoices(city, 'school').length > before);
  for (const kind of ['school', 'housing', 'library', 'farm', 'vineyard']) {
    for (const { tiles } of orderChoices(city, kind)) {
      for (const [x, y] of tiles) {
        assert.equal(riverKind(x + 4, y), 'grass');
        assert.equal(isInsideWalls(city, x, y), !['farm', 'vineyard'].includes(kind), `${kind} on ${x},${y}`);
      }
    }
  }
  assert.ok(orderChoices(city, 'school').some(({ y }) => y < -4) && orderChoices(city, 'school').some(({ y }) => y > 20));
});

test('a farm where the wall must go: refused, named, and fine once it is gone', () => {
  const city = rich();
  city.roads.push(...line(19, 2, -12).map(([x, y]) => ({ x, y })), ...[18, 17].map((x) => ({ x, y: -8 })));
  const [spot] = orderChoices(city, 'farm').filter(({ tiles }) => tiles.some(([x, y]) => inside(DISTRICTS['district-north'].box, x, y)));
  placeOrder(city, spot);
  completeProject(city, city.projects[0]);
  const { reason, things } = planOrder(city, 'district-north');
  assert.equal(reason, 'districtFarm');
  assert.equal(things.length, 1, 'one farm, named once');
  const farm = thingOn(city, ...things[0]);
  assert.ok(farm);
  const count = city.buildings.length;
  demolish(city, [farm, farm]);
  assert.equal(city.buildings.length, count - 1, 'nothing else goes with it');
  assert.ok(planOrder(city, 'district-north').plan);
});

test('saved half way and afterwards, walls and sites come back the same', () => {
  let city = rich();
  for (const kind of GROWTH) {
    const { project } = placeOrder(city, planOrder(city, kind).plan);
    for (let part = 0; part < 20; part += 1) advanceProject(project, 3, 1);
    city = reopened(city);
    assert.equal(city.projects[0].kind, kind);
    while (!advanceProject(city.projects[0], 3, 1));
    completeProject(city, city.projects[0]);
    assert.deepEqual(reopened(city), city);
  }
  const torn = serializeCity(city);
  torn.walls = torn.walls.filter(({ y }) => y !== -12);
  assert.throws(() => restoreCity(torn), /walls/);
});

test('a save from before the districts loads with none', () => {
  const old = serializeCity(createGameState());
  for (const kind of GROWTH) delete old.built[kind];
  const city = restoreCity(old);
  assert.deepEqual(GROWTH.map((kind) => city.built[kind]), [0, 0]);
  assert.ok(planOrder(Object.assign(city, { denarii: 9000 }), 'district-north').plan);
});

test('a plot picked in the new district is taken there', () => {
  const city = both();
  const [spot] = orderChoices(city, 'housing').filter(({ y }) => y < -5);
  assert.ok(planAt(city, 'housing', spot.x, spot.y).plan);
});

test('every word for the districts is there in three languages', () => {
  for (const words of Object.values(translations)) {
    for (const kind of DISTRICT_KINDS) {
      for (const name of [kind, `label_${kind}`, `built_${kind}`, `orderNoSpot_${kind}`]) assert.ok(words[name], name);
    }
    for (const name of ['advice_expand', 'advice_districtFarm', 'advice_districtWay', 'districtNeedsNorth', 'districtOnce']) assert.ok(words[name], name);
  }
});

test('the north gate lets households in more often, and a card never slows that', () => {
  const city = rich();
  assert.equal(arrivalRate(city), welcome(city));
  open(city, 'district-north');
  assert.ok(Math.abs(4 * welcome(city) / arrivalRate(city) - 3) < 1e-9);
});

// Acceptance for #52: five years on the advisor's word, with and without
// the north. Without: a site that never gets anywhere, so the advisor does
// not ask again, and no goal that waits for it.
const five = (expand, movingIn) => {
  const city = createGameState();
  const stuck = { kind: 'district-north', x: 18, y: -4, tiles: [], streets: [], progress: 0 };
  if (!expand) {
    city.projects.push(stuck);
    city.goalsMet.push('north');
  }
  return playCity({ city, movingIn, years: 5, onDay: () => { stuck.progress = 0; } });
};
for (const movingIn of ['newest', 'oldest']) {
  test(`five years with the north (${movingIn} homes first): at least 30% more people than without, and work for them`, () => {
    const [without, grown] = [five(false, movingIn), five(true, movingIn)];
    assert.equal(without.city.built['district-north'], 0);
    assert.equal(grown.city.built['district-north'], 1, 'the advisor suggests it by itself');
    assert.ok(grown.city.population >= without.city.population * 1.3, `${without.city.population} → ${grown.city.population}`);
    assert.ok(grown.seen.maxUnemployment <= 0.2, `${grown.seen.maxUnemployment}`);
    assert.deepEqual(grown.seen.unbuildableAdvice, []);
  });
}
