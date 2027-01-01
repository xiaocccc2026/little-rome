import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atlasPictures, packAtlas } from '../tools/make-atlas.mjs';

const root = new URL('../', import.meta.url);

test('the atlas holds every picture main.js used to preload one by one', () => {
  const atlas = JSON.parse(readFileSync(new URL('assets/atlas/atlas.json', root), 'utf8'));
  assert.deepEqual(Object.keys(atlas.frames).sort(),
    atlasPictures().map(([name]) => name).sort(),
    'run node tools/make-atlas.mjs');
});

test('the atlas is the one the pictures now make, pixel for pixel', () => {
  const { png, json } = packAtlas();
  assert.equal(readFileSync(new URL('assets/atlas/atlas.json', root), 'utf8'), json,
    'run node tools/make-atlas.mjs');
  assert.ok(readFileSync(new URL('assets/atlas/atlas.png', root)).equals(png),
    'run node tools/make-atlas.mjs');
});

test('a first visit fetches the modules side by side, not in a waterfall', () => {
  const index = readFileSync(new URL('index.html', root), 'utf8');
  const imports = Object.values(
    JSON.parse(index.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports);
  const version = index.match(/src\/main\.js\?v=([\d.]+)"/)[1];
  const preloaded = [...index.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)]
    .map(([, href]) => href);
  assert.deepEqual(preloaded.sort(), [`./src/main.js?v=${version}`, ...imports].sort(),
    'every module in the import map needs a modulepreload line in index.html');
  // Phaser comes from the project itself, so no CDN can stop the game (#202).
  assert.match(index, /<script defer src="vendor\/phaser\.min\.js\?v=[\d.]+"><\/script>/);
  assert.ok(!index.includes('cdn.jsdelivr.net'));
});
