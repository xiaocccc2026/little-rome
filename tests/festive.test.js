import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, MOST, crierFor, festiveStreets, plantFrame, plantsFor, playgroundFor } from '../src/festive.js';
import { openGround, streetsOf, yardsFor } from '../src/critters.js';
import { FESTIVAL_SITES, GUARDS, QUAY, TREES } from '../src/city-art.js';
import { SEASONS } from '../src/season.js';
import { createGameState } from '../src/game-state.js';
import { playCity } from './play-city.mjs';

const grown = playCity({ years: 1.6 }).city;
const cities = { new: createGameState(), port: createGameState('port'), frontier: createGameState('frontier'), grown };
const BIG = { id: 'floralia', size: 'big' };

test('never more than allowed, in any city', () => {
  for (const [name, city] of Object.entries(cities)) {
    const { garlands, lamps } = festiveStreets(city, TREES, BIG);
    assert.ok(garlands.length <= MOST.garlands && lamps.length <= MOST.lamps, name);
    assert.ok(plantsFor(city, TREES).length <= MOST.plants, name);
  }
  assert.ok(festiveStreets(grown, TREES, BIG).garlands.length > 5 && plantsFor(grown, TREES).length > 20, 'a grown city has plenty');
});

test('no festival, nothing in the streets; a small one hangs half as much', () => {
  assert.deepEqual(festiveStreets(grown, TREES, null), { garlands: [], lamps: [] });
  const small = festiveStreets(grown, TREES, { ...BIG, size: 'small' });
  assert.ok(small.garlands.length > 0 && small.garlands.length <= MOST.garlands / 2 && small.lamps.length <= MOST.lamps / 2);
});

test('festival things stand at the edge of a street, and never two on one tile', () => {
  const streets = streetsOf(grown);
  const { garlands, lamps } = festiveStreets(grown, TREES, BIG);
  const all = [...garlands, ...lamps];
  assert.equal(new Set(all.map(({ tile }) => String(tile))).size, all.length);
  for (const { tile: [x, y], side } of all) {
    assert.ok(streets.has(`${x},${y}`));
    assert.ok(!streets.has(side === 'right' ? `${x},${y - 1}` : `${x - 1},${y}`), 'not across the way');
  }
});

test('plants grow on open grass only, not where the guards, a festival or goods stand', () => {
  const kept = new Set([...GUARDS, ...FESTIVAL_SITES, ...Object.values(QUAY)].map(String));
  for (const [name, city] of Object.entries(cities)) {
    const open = openGround(city, TREES);
    for (const tile of plantsFor(city, TREES)) assert.ok(open(...tile) && !kept.has(String(tile)), `${name}: ${tile}`);
  }
});

test('each season has pictures of its own, and a tile keeps its kind', () => {
  SEASONS.forEach((season, index) => {
    for (const tile of plantsFor(grown, TREES)) {
      const frame = plantFrame(season, tile);
      assert.ok(frame >= index * KINDS && frame < (index + 1) * KINDS);
      assert.equal(frame % KINDS, plantFrame('spring', tile));
    }
  });
});

test('children play on free ground, away from the cats and the pigeons, and only where people live', () => {
  const { tiles } = playgroundFor(grown, TREES);
  const open = openGround(grown, TREES);
  const { cats, pigeons } = yardsFor(grown, TREES);
  const theirs = [...cats.flat(), ...pigeons].map(String);
  for (const tile of tiles) assert.ok(open(...tile) && !theirs.includes(String(tile)));
  const empty = { ...grown, residences: grown.residences.map((home) => ({ ...home, residents: 0 })) };
  assert.equal(playgroundFor(empty, TREES), null);
  assert.equal(crierFor(empty, TREES), null);
});

test('the crier stands beside an open market, not in a guard’s place, and is gone without one', () => {
  const { tile } = crierFor(grown, TREES);
  assert.ok(!GUARDS.map(String).includes(String(tile)));
  const shut = { ...grown, buildings: grown.buildings.map((item) => (item.kind === 'market' ? { ...item, complete: false } : item)) };
  assert.equal(crierFor(shut, TREES), null);
});
