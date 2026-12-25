// The app icons (#77): the triumphal arch on Roman red, whole-number
// scaling only, so the pixels stay square.
// Usage: node tools/generate-app-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const at = (file) => new URL(`../assets/${file}`, import.meta.url);
const arch = decodePng(readFileSync(at('buildings/arch.png')));
const RED = [0x8c, 0x38, 0x28];
// `scale` is per art pixel. Android may cut the third to a circle of 80%.
const ICONS = [['icon-192', 192, 1], ['icon-512', 512, 3], ['icon-512-maskable', 512, 2]];

mkdirSync(at('app/'), { recursive: true });
for (const [name, size, scale] of ICONS) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...RED, 255], i);
  const left = Math.floor((size - arch.width * scale) / 2);
  const top = Math.floor((size - arch.height * scale) / 2);
  for (let y = 0; y < arch.height * scale; y += 1) {
    for (let x = 0; x < arch.width * scale; x += 1) {
      const from = (Math.floor(y / scale) * arch.width + Math.floor(x / scale)) * 4;
      if (arch.data[from + 3] > 0) data.set([...arch.data.slice(from, from + 3), 255], ((top + y) * size + left + x) * 4);
    }
  }
  writeFileSync(at(`app/${name}.png`), encodePng({ width: size, height: size, data }));
}
