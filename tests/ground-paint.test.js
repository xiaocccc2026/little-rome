import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodePng } from '../tools/png.mjs';
import { DARKER, PALETTE, PIXEL_TILES, SEASON_GROUND, recolourPixels, shadePixels } from '../src/pixel-art.js';
import { BLOCK, createGround, paletteNumbers } from '../src/ground-paint.js';

const tiles = PIXEL_TILES.map(({ key }) =>
  decodePng(readFileSync(new URL(`../assets/pixel/${key}.png`, import.meta.url))));
const width = BLOCK * 2 + 40;
const height = BLOCK + 30;
const whole = { left: 0, top: 0, right: width, bottom: height };
const isShaded = (x, y) => (x * 7 + y * 3) % 11 < 4;
const spots = [];
for (let y = -10; y < height; y += 24) for (let x = -20; x < width; x += 48) spots.push([x, y]);

// The way it was done before #46: stamp RGBA, shade, then recolour.
function fullRepaint(season, tileAt) {
  const image = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const put = (x, y, rgba) => image.data.set(rgba, (y * width + x) * 4);
  const grass = [1, 3, 5].map((i) => parseInt(PALETTE.G2.slice(i, i + 2), 16));
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) put(x, y, [...grass, 255]);
  spots.forEach(([left, top], i) => {
    const tile = tileAt(i);
    for (let y = 0; y < tile.height; y += 1) {
      for (let x = 0; x < tile.width; x += 1) {
        const from = (y * tile.width + x) * 4;
        const [px, py] = [left + x, top + y];
        if (tile.data[from + 3] && px >= 0 && py >= 0 && px < width && py < height) put(px, py, tile.data.subarray(from, from + 4));
      }
    }
  });
  shadePixels(image, isShaded);
  recolourPixels(image, SEASON_GROUND[season]);
  return Buffer.from(image.data);
}

function setUp() {
  const shown = new Uint8ClampedArray(width * height * 4);
  let blocks = 0;
  const ground = createGround({
    width, height,
    clock: () => 0,
    screen: (pixels, left, top, w, h) => {
      blocks += 1;
      for (let y = 0; y < h; y += 1) shown.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), ((top + y) * width + left) * 4);
    }
  });
  const paint = (area, tileAt) => {
    ground.fill(area, 'G2');
    spots.forEach(([x, y], i) => ground.stamp(area, paletteNumbers(tileAt(i)), x, y));
    const w = area.right - area.left;
    const shaded = new Uint8Array(w * (area.bottom - area.top));
    shaded.forEach((_, i) => { shaded[i] = isShaded(area.left + i % w, area.top + Math.floor(i / w)) ? 1 : 0; });
    ground.shade(area, shaded);
    ground.show(area);
  };
  const spread = () => { while (ground.spreading) ground.step(0); };
  return { ground, paint, spread, picture: () => Buffer.from(shown), count: () => blocks };
}
const first = (i) => tiles[i % tiles.length];
const later = (i) => tiles[(i * 5 + 3) % tiles.length];

test('every ground tile survives as palette numbers', () => {
  const keys = Object.keys(PALETTE);
  for (const tile of tiles) {
    paletteNumbers(tile).numbers.forEach((number, i) => {
      const [r, g, b, a] = tile.data.subarray(i * 4, i * 4 + 4);
      if (a === 0) { assert.equal(number, 255); return; }
      assert.equal(PALETTE[keys[number]], `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`);
    });
  }
  assert.ok(keys.every((key) => DARKER[key]));
});

test('a colour the browser blurred a little still finds its palette colour', () => {
  const { numbers } = paletteNumbers({ width: 1, height: 1, data: [0x64 + 1, 0x85 - 1, 0x40, 255] });
  assert.equal(Object.keys(PALETTE)[numbers[0]], 'G2');
});

test('each season spread block by block equals a full repaint, pixel for pixel', () => {
  const { ground, paint, spread, picture } = setUp();
  paint(whole, first);
  assert.ok(picture().equals(fullRepaint('spring', first)));
  for (const season of ['summer', 'autumn', 'winter', 'spring']) {
    ground.setSeason(SEASON_GROUND[season], { spread: true });
    spread();
    assert.ok(picture().equals(fullRepaint(season, first)), season);
  }
});

test('building something while a season spreads still ends in the right picture', () => {
  const { ground, paint, spread, picture } = setUp();
  paint(whole, first);
  ground.setSeason(SEASON_GROUND.winter, { spread: true });
  ground.step(0);
  // Across blocks already done and blocks still waiting; then everywhere,
  // so the picture can be compared with one full repaint.
  paint({ left: BLOCK - 50, top: BLOCK - 40, right: BLOCK + 70, bottom: height }, later);
  spread();
  const patched = picture();
  paint(whole, first);
  paint({ left: BLOCK - 50, top: BLOCK - 40, right: BLOCK + 70, bottom: height }, later);
  assert.ok(picture().equals(patched));
  paint(whole, later);
  assert.ok(picture().equals(fullRepaint('winter', later)));
});

test('a season cut short by the next one leaves no old blocks', () => {
  const { ground, paint, spread, picture } = setUp();
  paint(whole, first);
  ground.setSeason(SEASON_GROUND.summer, { spread: true });
  ground.step(0);
  ground.step(0);
  ground.setSeason(SEASON_GROUND.autumn, { spread: true });
  spread();
  assert.ok(picture().equals(fullRepaint('autumn', first)));
});

test('one block a frame when there is no time to spare', () => {
  const { ground, paint, count } = setUp();
  paint(whole, first);
  const before = count();
  ground.setSeason(SEASON_GROUND.winter, { spread: true });
  assert.equal(count(), before);
  ground.step(0);
  assert.equal(count(), before + 1);
  for (let i = 0; i < 5; i += 1) ground.step(0);
  assert.equal(ground.spreading, false);
  assert.equal(count(), before + 6);
  ground.step(0);
  assert.equal(count(), before + 6);
});
