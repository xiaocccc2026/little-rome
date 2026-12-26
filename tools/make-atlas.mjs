// Packs the pictures main.js preloads first — buildings, ground tiles,
// people and effects — into one atlas (#195), so a first visit asks for
// two files instead of 272. The single pictures stay where they are:
// the codex and event cards still show some of them as page pictures,
// and this tool reads them. Run it after adding or redrawing one of
// those pictures: node tools/make-atlas.mjs
// tests/atlas.test.js fails when the atlas no longer matches the lists.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CITY_ART_KEYS, EFFECT_ART } from '../src/city-art.js';
import { PIXEL_TILES } from '../src/pixel-art.js';
import { PEOPLE } from '../src/people-art.js';
import { decodePng, encodePng } from './png.mjs';

const root = new URL('../', import.meta.url);

// Frame name -> the picture it holds. The prefix says which list it is
// from, because a building and a tile could one day share a name.
export const atlasPictures = () => [
  ...CITY_ART_KEYS.map((key) => [`building:${key}`, `assets/buildings/${key}.png`]),
  ...PIXEL_TILES.map(({ key }) => [`tile:${key}`, `assets/pixel/${key}.png`]),
  ...Object.keys(PEOPLE).map((look) => [`people:${look}`, `assets/people/${look}.png`]),
  ...Object.keys(EFFECT_ART).map((key) => [`effect:${key}`, `assets/effects/${key}.png`])
];

const WIDTH = 1024;
const PAD = 2; // clear pixels between pictures, so none bleeds into another

export function packAtlas() {
  const pictures = atlasPictures().map(([name, path]) => ({
    name, ...decodePng(readFileSync(new URL(path, root)))
  })).sort((a, b) => b.height - a.height || a.name.localeCompare(b.name));
  let x = PAD;
  let y = PAD;
  let shelf = 0;
  for (const picture of pictures) {
    if (x + picture.width + PAD > WIDTH) { x = PAD; y += shelf + PAD; shelf = 0; }
    picture.x = x;
    picture.y = y;
    x += picture.width + PAD;
    shelf = Math.max(shelf, picture.height);
  }
  const height = y + shelf + PAD;
  const data = new Uint8Array(WIDTH * height * 4);
  for (const { x: left, y: top, width, height: tall, data: pixels } of pictures) {
    for (let row = 0; row < tall; row += 1) {
      data.set(pixels.subarray(row * width * 4, (row + 1) * width * 4),
        ((top + row) * WIDTH + left) * 4);
    }
  }
  const frames = {};
  for (const { name, x: left, y: top, width, height: tall } of pictures) {
    frames[name] = {
      frame: { x: left, y: top, w: width, h: tall },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: width, h: tall },
      sourceSize: { w: width, h: tall }
    };
  }
  return {
    png: encodePng({ width: WIDTH, height, data }),
    json: `${JSON.stringify({
      frames,
      meta: { image: 'atlas.png', format: 'RGBA8888', size: { w: WIDTH, h: height }, scale: '1' }
    })}\n`,
    count: pictures.length,
    width: WIDTH,
    height
  };
}

if (process.argv[1]?.endsWith('make-atlas.mjs')) {
  const { png, json, count, width, height } = packAtlas();
  mkdirSync(new URL('assets/atlas/', root), { recursive: true });
  writeFileSync(new URL('assets/atlas/atlas.png', root), png);
  writeFileSync(new URL('assets/atlas/atlas.json', root), json);
  console.log(`wrote assets/atlas/atlas.png (${width}x${height}, ${png.length} bytes) and atlas.json, ${count} pictures`);
}
