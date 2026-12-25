import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { RIVER_MOST, glintsFor, glitterFor, laneFor, openWater, pondFor } from '../src/river-life.js';
import { BERTH } from '../src/city-art.js';
import { riverKind } from '../src/pixel-art.js';
import { tilesOfBuilding } from '../src/services.js';
import { createGameState } from '../src/game-state.js';
import { playCity } from './play-city.mjs';

const cities = {
  new: createGameState(), port: createGameState('port'), frontier: createGameState('frontier'), grown: playCity({ years: 2.5 }).city
};
const along = ({ from, to }) => Array.from({ length: to[0] - from[0] + 1 }, (_, step) => [from[0] + step, from[1]]);

test('the boat and the ducks stay on open water: no bank, bridge or dock', () => {
  for (const [name, city] of Object.entries(cities)) {
    const taken = new Set([...city.roads.map(({ x, y }) => [x, y]), ...city.buildings.flatMap(tilesOfBuilding)].map(String));
    const way = [...along(laneFor(city)), ...along(pondFor(city))];
    assert.ok(way.length >= 6, name);
    for (const [x, y] of [...way, ...glitterFor(city)]) {
      assert.ok(riverKind(x + 4, y).startsWith('water') && !taken.has(`${x},${y}`), `${name}: ${x},${y}`);
    }
  }
});

test('they keep out of the way of the merchant ships', () => {
  for (const city of Object.values(cities)) {
    const { from, to } = laneFor(city);
    assert.ok(from[0] > BERTH.x || from[1] < BERTH.y - 1);
    const pond = pondFor(city);
    assert.ok(pond.from[1] > BERTH.y);
    assert.ok(to[0] > from[0]);
  }
});

test('the boat turns before something new that stands in the river', () => {
  const { from, to } = laneFor(cities.new);
  const crossed = { ...cities.new, aqueducts: [{ x: to[0], y: to[1] }] };
  assert.ok(!openWater(crossed)(...to));
  const now = laneFor(crossed);
  if (now) assert.ok(!along(now).map(String).includes(String(to)));
  const full = { ...cities.new, aqueducts: Array.from({ length: 60 }, (_, x) => [15, 16, 17, 18, 19].map((y) => ({ x: x - 20, y }))).flat() };
  assert.equal(laneFor(full), null);
  assert.equal(pondFor(full), null);
  assert.ok(from[0] < to[0]);
});

test('few glints at night, none under clouds, never more than allowed', () => {
  assert.equal(glintsFor({ night: false, wet: false }), RIVER_MOST.glints);
  assert.ok(glintsFor({ night: true, wet: false }) < RIVER_MOST.glints);
  assert.equal(glintsFor({ night: false, wet: true }), 0);
});

test('every picture is there', () => {
  for (const name of ['fisher', 'drake', 'duck', 'glint', 'wake']) {
    assert.ok(existsSync(new URL(`../assets/critters/${name}.png`, import.meta.url)), name);
  }
});
