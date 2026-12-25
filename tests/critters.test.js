import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CHIMNEYS, MOST, hearthsOf, nextStep, openGround, pastureFor, streetsOf, yardsFor } from '../src/critters.js';
import { CITY_ART, TREES, houseArt } from '../src/city-art.js';
import { isInsideWalls } from '../src/orders.js';
import { tilesOfBuilding } from '../src/services.js';
import { createGameState } from '../src/game-state.js';
import { playCity } from './play-city.mjs';

const grown = playCity({ years: 2.5 }).city;
const cities = { new: createGameState(), port: createGameState('port'), frontier: createGameState('frontier'), grown };
const tilesOf = ({ cats, pigeons }) => [...cats.flat(), ...pigeons];

test('never more animals than allowed, in any city', () => {
  for (const [name, city] of Object.entries(cities)) {
    const { cats, pigeons } = yardsFor(city, TREES);
    assert.ok(cats.length <= MOST.cats && pigeons.length <= 3 && hearthsOf(city).length <= MOST.hearths, name);
  }
  const { cats, pigeons } = yardsFor(grown, TREES);
  assert.ok(cats.length > 0 && pigeons.length > 0 && pastureFor(grown, TREES) && hearthsOf(grown).length > 0, 'a grown city has some of each');
});

test('they only stand on open grass: not on streets, buildings, walls, trees or water', () => {
  for (const [name, city] of Object.entries(cities)) {
    const taken = new Set([
      ...[...city.roads, ...city.residences, ...city.walls, ...TREES].map(({ x, y }) => [x, y]), ...city.buildings.flatMap(tilesOfBuilding)
    ].map(String));
    for (const tile of tilesOf(yardsFor(city, TREES))) assert.ok(!taken.has(String(tile)), `${name}: ${tile}`);
  }
});

test('the sheep have nine free tiles outside the walls', () => {
  for (const city of Object.values(cities)) {
    const pasture = pastureFor(city, TREES);
    const open = openGround(city, TREES);
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      const [x, y] = [pasture[0] + i, pasture[1] + j];
      assert.ok(open(x, y) && !isInsideWalls(city, x, y), `${x},${y}`);
    }
  }
});

test('the same city gives the same places, and an order there moves them', () => {
  assert.deepEqual(yardsFor(grown, TREES), yardsFor(grown, TREES));
  const [[cat]] = yardsFor(grown, TREES).cats;
  const busy = { ...grown, projects: [...grown.projects, { tiles: [cat] }] };
  assert.ok(!tilesOf(yardsFor(busy, TREES)).some((tile) => String(tile) === String(cat)));
});

test('smoke only from lived-in houses that are not on fire', () => {
  const homes = structuredClone(grown);
  homes.residences.forEach((home) => { home.fire = { day: 1 }; });
  assert.equal(hearthsOf(homes).length, 0);
  homes.residences.forEach((home) => { delete home.fire; home.residents = 0; });
  assert.equal(hearthsOf(homes).length, 0);
  for (const home of hearthsOf(grown)) assert.ok(CHIMNEYS[houseArt(home)]);
  for (const [art, [x, y]] of Object.entries(CHIMNEYS)) assert.ok(x < CITY_ART[art].size[0] && y < CITY_ART[art].size[1], art);
});

test('a dog stays on the streets inside the walls and only turns back at a dead end', () => {
  const streets = streetsOf(grown);
  let at = [...streets][0].split(',').map(Number);
  let from = null;
  for (let i = 0; i < 400; i += 1) {
    const next = nextStep(streets, at, from, (i * 0.37) % 1);
    assert.ok(streets.has(String(next)) && Math.abs(next[0] - at[0]) + Math.abs(next[1] - at[1]) === 1);
    if (from && String(next) === String(from)) {
      assert.equal([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => streets.has(`${at[0] + a},${at[1] + b}`)).length, 1);
    }
    [from, at] = [at, next];
  }
  assert.equal(nextStep(new Set(['1,1']), [1, 1], null, 0.5), null);
});

test('every critter has its picture', () => {
  for (const name of ['cat-orange', 'cat-grey', 'cat-black', 'dog', 'pigeon', 'sheep', 'hearth']) {
    assert.ok(existsSync(new URL(`../assets/critters/${name}.png`, import.meta.url)), name);
  }
});

test('nobody sits under the aqueduct or on the spring', () => {
  const { cats: [[cat]], pigeons: [bird] } = yardsFor(grown, TREES);
  const pasture = pastureFor(grown, TREES);
  const crossed = { ...grown, spring: pasture, aqueducts: [cat, bird].map(([x, y]) => ({ x, y, wet: true })) };
  const now = tilesOf(yardsFor(crossed, TREES)).map(String);
  for (const tile of [cat, bird]) assert.ok(!now.includes(String(tile)), String(tile));
  assert.notDeepEqual(pastureFor(crossed, TREES), pasture);
});

test('nobody sits on a flower bed the player put down', () => {
  const { cats: [[cat]] } = yardsFor(grown, TREES);
  const [x, y] = cat;
  assert.ok(openGround(grown, TREES)(x, y));
  assert.ok(!openGround({ ...grown, decor: [{ kind: 'flowers', x, y }] }, TREES)(x, y));
});
