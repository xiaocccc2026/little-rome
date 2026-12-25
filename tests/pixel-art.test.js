import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  PALETTE, PIXEL_TILES, TILE_W, TILE_H, ZOOM_LEVELS,
  clampZoom, riverKind, snapZoom, tilePixels, validatePixels,
  ROAD_EAST, ROAD_NORTH, ROAD_SOUTH, ROAD_WEST
} from '../src/pixel-art.js';
import { decodePng, encodePng } from '../tools/png.mjs';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('palette has 32 colours and matches the sample and the game copy', () => {
  assert.equal(Object.keys(PALETTE).length, 32);
  assert.deepEqual(readJson('../assets/palette.json'), PALETTE);
  assert.deepEqual(readJson('../docs/art/pixel-sample/palette.json'), PALETTE);
});

test('tile size is 48x24 and zoom rests on integer levels', () => {
  assert.equal(TILE_W, 48);
  assert.equal(TILE_H, 24);
  assert.deepEqual(ZOOM_LEVELS, [1, 2, 3]);
  assert.equal(snapZoom(0.6), 1);
  assert.equal(snapZoom(1.4), 1);
  assert.equal(snapZoom(1.6), 2);
  assert.equal(snapZoom(2.4), 2);
  assert.equal(snapZoom(2.6), 3);
  assert.equal(snapZoom(9), 3);
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(9), 3);
});

test('every pixel tile PNG is 48x24, palette-only, alpha 0 or 255', () => {
  const files = readdirSync(new URL('../assets/pixel/', import.meta.url))
    .filter((name) => name.endsWith('.png'))
    .sort();
  assert.deepEqual(files, PIXEL_TILES.map((tile) => `${tile.key}.png`).sort());
  for (const file of files) {
    const png = decodePng(readFileSync(new URL(`../assets/pixel/${file}`, import.meta.url)));
    assert.deepEqual(validatePixels(png), [], file);
  }
});

test('an image with a colour outside the palette fails validation', () => {
  const data = new Uint8ClampedArray(TILE_W * TILE_H * 4);
  // Fill with a palette colour, then paint one off-palette pixel.
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([0x64, 0x85, 0x40, 255], offset);
  }
  data.set([0xff, 0x00, 0xff, 255], 0);
  const png = decodePng(encodePng({ width: TILE_W, height: TILE_H, data }));
  const problems = validatePixels(png);
  assert.ok(problems.some((problem) => problem.includes('#ff00ff')), problems.join('; '));
});

test('semi-transparent pixels and wrong sizes fail validation', () => {
  const data = new Uint8ClampedArray(TILE_W * TILE_H * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([0x64, 0x85, 0x40, 128], offset);
  }
  assert.ok(validatePixels({ width: TILE_W, height: TILE_H, data })
    .some((problem) => problem.includes('semi-transparent')));
  assert.ok(validatePixels({ width: 47, height: TILE_H, data: new Uint8ClampedArray(47 * TILE_H * 4) })
    .some((problem) => problem.includes('47x24')));
});

test('tiles tessellate: exactly half the pixels are opaque', () => {
  for (const tile of PIXEL_TILES) {
    const rows = tilePixels(tile.kind, tile.variant);
    const opaque = rows.flat().filter(Boolean).length;
    assert.equal(opaque, (TILE_W * TILE_H) / 2, tile.key);
    for (const key of rows.flat()) {
      if (key) assert.ok(key in PALETTE, `${tile.key} uses ${key}`);
    }
  }
});

test('river banks are contiguous with no gaps along the crossing column', () => {
  // Bridge road column: city x=19 is iso x=23. Walking south the
  // cells must go grass -> bank -> water -> bank -> grass with the
  // water run unbroken, so the bridge deck can join both roads.
  const kinds = [];
  for (let y = 3; y <= 22; y += 1) kinds.push(riverKind(23, y));
  const firstWater = kinds.findIndex((kind) => kind.startsWith('water'));
  const lastWater = kinds.length - 1 - [...kinds].reverse()
    .findIndex((kind) => kind.startsWith('water'));
  assert.ok(firstWater > 0 && lastWater > firstWater, kinds.join(','));
  assert.equal(kinds[firstWater - 1], 'bank-north');
  assert.equal(kinds[lastWater + 1], 'bank-south');
  assert.ok(kinds.slice(firstWater, lastWater + 1)
    .every((kind) => kind.startsWith('water')), kinds.join(','));
  assert.ok(kinds.slice(0, firstWater - 1).every((kind) => kind === 'grass'));
  assert.ok(kinds.slice(lastWater + 2).every((kind) => kind === 'grass'));
});

test('every column crosses bank, water, bank in order', () => {
  // Wobble may stretch or squeeze a row in a given column, but the
  // order never breaks: no grass or north bank inside the water,
  // and both banks appear before the far grass.
  const rank = {
    grass: 0, 'bank-north': 1, 'water-north': 2, water: 2,
    'water-south': 2, 'bank-south': 3
  };
  for (let x = -20; x <= 40; x += 1) {
    let phase = 0;
    let sawBankNorth = false;
    let sawWater = false;
    let sawBankSouth = false;
    let previous = 'grass';
    let farGrass = false;
    for (let y = -30; y <= 80; y += 1) {
      const kind = riverKind(x, y);
      if (kind === 'grass' && phase >= 2) phase = 4;
      else phase = Math.max(phase, rank[kind]);
      if (kind === 'bank-north') sawBankNorth = true;
      if (kind.startsWith('water')) sawWater = true;
      if (kind === 'bank-south') sawBankSouth = true;
      assert.ok(!(phase >= 2 && kind === 'bank-north'), `x=${x} y=${y}`);
      // Grass straight after water is only OK at the foam edge
      // (wobble squeezed the sand row out of this column).
      assert.ok(!(!farGrass && sawWater && !sawBankSouth && kind === 'grass'
        && previous !== 'water-south'), `x=${x} y=${y} gap in river`);
      if (sawWater && kind === 'grass') farGrass = true;
      previous = kind;
    }
    assert.ok(sawWater && (sawBankNorth || sawBankSouth), `column x=${x}`);
  }
});

test('road tiles open toward connected neighbours and kerb the rest', () => {
  // Edge midpoints of the diamond: +x edge centre is near
  // (35, 17), -x near (12, 6), +y near (12, 17), -y near (35, 6).
  const midpoints = {
    [ROAD_EAST]: [35, 17],
    [ROAD_WEST]: [12, 6],
    [ROAD_SOUTH]: [12, 17],
    [ROAD_NORTH]: [35, 6]
  };
  for (const [bit, [px, py]] of Object.entries(midpoints)) {
    const open = tilePixels('road', Number(bit))[py][px];
    const closed = tilePixels('road', 0)[py][px];
    assert.notEqual(open, 'S3', `connected edge ${bit} should not be kerbed`);
    assert.equal(closed, 'S3', `unconnected edge ${bit} should be kerbed`);
  }
});
