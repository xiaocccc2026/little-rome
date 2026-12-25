// The arena, the aqueduct and its fountains (#73).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPRING, aqueductArt, isBesideWater, wetTiles } from '../src/aqueduct.js';
import { COSTS } from '../src/balance.js';
import { CITY_ART, artFor, siteArt } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { demolish, thingOn } from '../src/demolish.js';
import { fireRisks } from '../src/events.js';
import { createGameState } from '../src/game-state.js';
import { adviceFor, currentGoal } from '../src/guidance.js';
import { translations } from '../src/i18n.js';
import {
  ORDER_SPECS, advanceProject, completeProject, placeOrder, planAt, planOrder, takenTiles, waitsForMoney
} from '../src/orders.js';
import { isServing, rangeOf, servicesOf } from '../src/services.js';
import { SCENARIO_IDS } from '../src/scenarios.js';
import { playCity } from './play-city.mjs';

const reopened = (city) => restoreCity(serializeCity(city));
const rich = (start) => Object.assign(createGameState(start), { denarii: 50000 });
const finish = (city, plan) => {
  const { project } = placeOrder(city, plan);
  for (let count = 0; !advanceProject(project, 3, 5, city); count += 1) assert.ok(count < 5000, `${plan.kind} never ends`);
  return completeProject(city, project);
};
const build = (city, kind, turn = 0) => finish(city, planOrder(city, kind, turn).plan);
const grown = () => {
  const city = rich();
  build(city, 'district-north');
  return city;
};
const staff = (building) => Object.assign(building, { workersAssigned: building.workersRequired });
const remove = (city, [x, y]) => demolish(city, [thingOn(city, x, y)]);

test('the spring lies north of the city, on free ground no district needs', () => {
  for (const start of SCENARIO_IDS) {
    const city = createGameState(start);
    assert.deepEqual(city.spring, SPRING);
    assert.ok(!takenTiles({ ...city, spring: null }).has(String(SPRING)));
    assert.ok(takenTiles(city).has(String(SPRING)), 'nothing gets built on it');
  }
  assert.ok(grown().built['district-north']);
});

test('joined to the spring a fountain runs, a gap stops it, mending brings it back', () => {
  const city = rich();
  const fountain = staff(build(city, 'fountain'));
  assert.ok(!isServing(fountain), 'dry at first');
  const { plan } = planOrder(city, 'aqueduct');
  assert.equal(plan.cost, plan.tiles.length * COSTS.aqueduct);
  assert.ok(isBesideWater(city, [[fountain.x, fountain.y]], new Set(plan.tiles.map(String))), 'the city leads it to the fountain');
  finish(city, plan);
  assert.ok(fountain.wet && isServing(fountain));
  assert.ok(city.aqueducts.every(({ wet }) => wet));
  assert.equal(planOrder(city, 'aqueduct').reason, 'noSpot', 'nothing else waits for water');
  // Take a piece out of the middle.
  const middle = plan.tiles[3];
  const before = city.denarii;
  assert.equal(remove(city, middle).refund, COSTS.aqueduct / 2);
  assert.equal(city.denarii, before + COSTS.aqueduct / 2);
  assert.ok(!fountain.wet && !isServing(fountain));
  assert.deepEqual(city.aqueducts.map(({ wet }) => Boolean(wet)), plan.tiles.filter((tile) => tile !== middle).map((_, index) => index < 3));
  assert.deepEqual(reopened(city), city);
  const mend = planOrder(city, 'aqueduct').plan;
  assert.deepEqual(mend.tiles, [middle], 'the pieces that still stand are used again');
  finish(city, mend);
  assert.ok(isServing(fountain));
  assert.equal(city.built.aqueduct, city.aqueducts.length);
  assert.deepEqual(reopened(city), city);
});

test('it crosses streets and straight walls, never houses or buildings', () => {
  const city = rich();
  const walls = new Map(city.walls.map(({ kind, x, y }) => [`${x},${y}`, kind]));
  const { plan } = planAt(city, 'aqueduct', 7, 3); // a free tile inside
  const crossed = plan.tiles.map((tile) => walls.get(String(tile))).filter(Boolean);
  assert.deepEqual(crossed, ['wall-x']);
  finish(city, plan);
  const [gapX, gapY] = plan.tiles.find((tile) => walls.has(String(tile)));
  assert.equal(aqueductArt(city, city.aqueducts.find(({ x, y }) => x === gapX && y === gapY)), 'aqueduct-y-wall');
  assert.equal(thingOn(city, gapX, gapY).type, 'aqueduct', 'over the wall it can be taken down');
  const solid = new Set([...city.residences.map(({ x, y }) => `${x},${y}`)]);
  assert.ok(city.aqueducts.every(({ x, y }) => !solid.has(`${x},${y}`)));
  const [home] = city.residences;
  assert.equal(planAt(city, 'aqueduct', home.x, home.y).reason, 'taken');
  assert.equal(planAt(city, 'aqueduct', 2, 2).reason, 'taken', 'the temple');
  assert.ok(planAt(city, 'aqueduct', 12, 15).reason);
  // On to the far side of the main street.
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  const south = planAt(city, 'aqueduct', 15, 8).plan;
  assert.ok(south.tiles.some((tile) => roads.has(String(tile))));
  finish(city, south);
  assert.ok(wetTiles(city).has('15,8'));
  // A street can be laid under it, a house cannot stand there.
  const open = city.aqueducts.find(({ x, y }) => y > -4 && !roads.has(`${x},${y}`) && planAt(city, 'road', x, y).plan);
  assert.ok(open);
  assert.equal(planAt(city, 'housing', open.x, open.y).reason, 'taken');
  for (const piece of city.aqueducts) assert.ok(CITY_ART[aqueductArt(city, piece)], aqueductArt(city, piece));
});

test('a village without a wall can still build one around its aqueduct', () => {
  const city = rich('frontier');
  finish(city, planAt(city, 'aqueduct', 7, 3).plan);
  build(city, 'city-wall');
  build(city, 'district-north');
  assert.ok(wetTiles(city).has('7,3'));
  assert.deepEqual(reopened(city), city);
});

test('a fountain counts as a well with a longer reach; a bathhouse with water reaches further', () => {
  const city = rich();
  const fountain = staff(build(city, 'fountain'));
  const wells = () => [...servicesOf(city).values()].filter((served) => served.has('well')).length;
  assert.equal(wells(), 0);
  const risk = () => [...fireRisks(city).values()].reduce((sum, value) => sum + value, 0);
  const before = risk();
  build(city, 'aqueduct');
  assert.ok(fountain.wet && wells() > 0);
  assert.ok(risk() < before, 'and fires are rarer');
  const bath = staff(build(city, 'bathhouse'));
  assert.equal(rangeOf(bath), 8);
  const reached = () => [...servicesOf(city).values()].filter((served) => served.has('bathhouse')).length;
  const dry = reached();
  build(city, 'aqueduct');
  assert.ok(bath.wet);
  assert.equal(rangeOf(bath), 12);
  assert.ok(reached() >= dry);
});

test('the arena is paid three times 500, and waits when the money is short', () => {
  const city = grown();
  const { plan } = planOrder(city, 'arena');
  assert.equal(plan.tiles.length, 25);
  city.denarii = 600;
  let { project } = placeOrder(city, plan);
  assert.equal(city.denarii, 100);
  for (let i = 0; i < 2000; i += 1) advanceProject(project, 3, 1, city);
  assert.ok(Math.abs(project.progress - 100 / 3) < 1e-9 && waitsForMoney(city, project));
  assert.equal(city.denarii, 100);
  // Saved and opened again: the same progress, the same money.
  const again = reopened(city);
  assert.deepEqual(again, city);
  [project] = again.projects;
  again.denarii = 1000;
  assert.ok(!waitsForMoney(again, project));
  for (let i = 0; i < 2000; i += 1) advanceProject(project, 3, 1, again);
  assert.deepEqual([again.denarii, project.paid, project.progress], [0, 3, 100]);
  const arena = completeProject(again, project);
  assert.deepEqual([arena.workersRequired, arena.public], [100, true]);
  assert.equal(planOrder(Object.assign(again, { denarii: 5000 }), 'arena').reason, 'oneArena');
  assert.equal(artFor(arena), 'arena');
  assert.equal(artFor(arena, { crowded: true }), 'arena-festival');
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([5, 5], progress)), ['arena-site-1', 'arena-site-2', 'arena-site-3']);
  assert.deepEqual(reopened(again), again);
  assert.equal(remove(again, [arena.x, arena.y]).refund, 750);
  assert.ok(planOrder(again, 'arena').plan, 'and it can be built once more');
});

test('a half-built arena gives half of what was paid', () => {
  const city = grown();
  const { project } = placeOrder(city, planOrder(city, 'arena').plan);
  while (project.paid < 2) advanceProject(project, 3, 1, city);
  assert.equal(project.cost, 1000);
  assert.equal(remove(city, project.tiles[0]).refund, 500);
  assert.equal(city.projects.length, 0);
});

test('an old city gets its spring beside what the player built there', () => {
  const old = serializeCity(createGameState());
  for (const key of ['spring', 'aqueducts']) delete old[key];
  for (const kind of ['arena', 'fountain', 'aqueduct']) delete old.built[kind];
  assert.deepEqual(restoreCity(old).spring, SPRING);
  const [x, y] = SPRING;
  old.buildings.push({ kind: 'wheat-farm', x: x + 1, y: y + 1, access: [x + 2, y], jobs: 10 });
  const city = restoreCity(old);
  assert.notDeepEqual(city.spring, SPRING);
  assert.ok(!takenTiles({ ...city, spring: null }).has(String(city.spring)));
  assert.equal(city.buildings.length, old.buildings.length, 'nothing is pulled down');
  assert.deepEqual([city.aqueducts, city.built.arena], [[], 0]);
  assert.throws(() => restoreCity({ ...serializeCity(city), spring: 'north' }));
});

for (const start of SCENARIO_IDS) {
  test(`${start}: five years with the advisor, work for most, never in debt`, () => {
    let least = Infinity;
    const { city, seen } = playCity({
      city: createGameState(start), years: 5, onDay: ({ denarii }) => { least = Math.min(least, denarii); }
    });
    assert.equal(city.built.arena, 1);
    assert.ok(seen.maxUnemployment <= 0.2, `${seen.maxUnemployment}`);
    assert.ok(least >= 0);
  });
}

test('the advisor keeps the arena for a full treasury while goals are left', () => {
  const city = grown();
  city.denarii = ORDER_SPECS.arena.cost * 3;
  assert.ok(currentGoal(city));
  assert.notEqual(adviceFor(city).order, 'arena', 'goals come first');
});

test('all of it has its words in three languages', () => {
  for (const words of Object.values(translations)) {
    for (const key of ['job_arena', 'job_fountain', 'costStages', 'spot_oneArena', 'spot_noWater', 'waterOn', 'waterOff',
      'arenaWaits', 'arenaStage', 'demolishParts', 'advice_arena', 'label_arena', 'label_fountain', 'label_aqueduct']) assert.ok(words[key], key);
  }
});
