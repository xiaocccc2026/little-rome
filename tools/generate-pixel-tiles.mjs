// Regenerate the pixel ground tiles and the in-game palette from
// src/pixel-art.js. Run after changing tile drawing or colours:
//   node tools/generate-pixel-tiles.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE, PIXEL_TILES, tileRgba, validatePixels } from '../src/pixel-art.js';
import { encodePng } from './png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pixelDir = join(root, 'assets', 'pixel');
mkdirSync(pixelDir, { recursive: true });

writeFileSync(join(root, 'assets', 'palette.json'), `${JSON.stringify(PALETTE, null, 1)}\n`);

for (const tile of PIXEL_TILES) {
  const rgba = tileRgba(tile.kind, tile.variant);
  const problems = validatePixels(rgba);
  if (problems.length > 0) {
    throw new Error(`${tile.key}: ${problems.join('; ')}`);
  }
  writeFileSync(join(pixelDir, `${tile.key}.png`), encodePng(rgba));
}
console.log(`wrote assets/palette.json and ${PIXEL_TILES.length} tiles to assets/pixel/`);
