import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  PEOPLE, PIXELS_PER_FRAME, WALK_FRAMES, facingFor, frameOf, personPixels, sheetRgba, walkFrame
} from '../src/people-art.js';
import { CARTS, STROLLERS, cartLook, cartRoute, routeTiles } from '../src/street-life.js';
import { createGameState } from '../src/game-state.js';
import { validatePixels } from '../src/pixel-art.js';
import { decodePng } from '../tools/png.mjs';

const looks = Object.keys(PEOPLE);
const people = looks.filter((look) => !look.startsWith('cart') && !PEOPLE[look].drawn);

test('every people sheet on disk is up to date, palette only, alpha 0 or 255', () => {
  const folder = new URL('../assets/people/', import.meta.url);
  assert.deepEqual(readdirSync(folder).sort(), looks.map((look) => `${look}.png`).sort());
  for (const look of looks) {
    const { width, height } = frameOf(look);
    const png = decodePng(readFileSync(new URL(`${look}.png`, folder)));
    assert.deepEqual(validatePixels(png, { width: width * WALK_FRAMES, height: height * 2 }), [], look);
    if (PEOPLE[look].drawn) continue;
    assert.ok(Buffer.from(png.data).equals(Buffer.from(sheetRgba(look).data)), `${look} needs regenerating`);
  }
});

test('men, women, old people and children are all on the street', () => {
  for (const kind of ['man', 'woman', 'elder', 'child']) {
    assert.ok(STROLLERS.some(({ look }) => look.startsWith(kind)), kind);
  }
});

test('feet stay on the ground line in every frame and nobody is a giant', () => {
  for (const look of people) {
    const { anchorY } = frameOf(look);
    for (const facing of ['front', 'back']) {
      for (let frame = 0; frame < WALK_FRAMES; frame += 1) {
        const rows = personPixels(look, facing, frame);
        const feet = rows[anchorY - 1].filter((key) => key === 'E0').length;
        assert.ok(feet >= 2, `${look} ${facing} ${frame}: feet off the ground`);
        const top = rows.findIndex((row) => row.some(Boolean));
        assert.ok(anchorY - top <= 20, `${look} is too tall`);
      }
    }
  }
});

test('the four walk frames are all different', () => {
  for (const look of looks.filter((item) => !PEOPLE[item].drawn)) {
    for (const facing of ['front', 'back']) {
      const frames = new Set([0, 1, 2, 3].map((frame) => JSON.stringify(personPixels(look, facing, frame))));
      // Carts and walkers: legs, arms or wheel change on each frame.
      assert.equal(frames.size, WALK_FRAMES, `${look} ${facing}`);
    }
  }
});

test('people face the way they walk, and frames follow distance', () => {
  const seen = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => facingFor(dx, dy));
  assert.deepEqual(seen, [
    { row: 0, flip: false }, { row: 0, flip: true }, { row: 1, flip: true }, { row: 1, flip: false }
  ]);
  assert.equal(walkFrame(0), 0);
  assert.equal(walkFrame(PIXELS_PER_FRAME), 1);
  assert.equal(walkFrame(PIXELS_PER_FRAME * WALK_FRAMES), 0);
});

test('every step of every route is on a road', () => {
  const roads = new Set(createGameState().roads.map(({ x, y }) => `${x},${y}`));
  for (const route of [...STROLLERS.map(({ route: r }) => r), ...CARTS.map(cartRoute)]) {
    for (const [x, y] of routeTiles(route)) assert.ok(roads.has(`${x},${y}`), `${x},${y}`);
  }
  assert.throws(() => routeTiles([[0, 0], [1, 1]]), /diagonal/);
});

test('carts go out loaded and come back empty', () => {
  const cart = CARTS.find(({ good }) => good === 'wheat');
  const route = cartRoute(cart);
  assert.equal(cartLook(cart, 1), 'cart-grain');
  assert.equal(cartLook(cart, cart.out.length - 1), 'cart-grain');
  assert.equal(cartLook(cart, cart.out.length), 'cart-empty');
  assert.equal(cartLook(cart, 0), 'cart-empty');
  assert.equal(route.length, cart.out.length * 2 - 2);
});
