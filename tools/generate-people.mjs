// Regenerate the people and cart sheets from src/people-art.js:
//   node tools/generate-people.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { PEOPLE, sheetRgba } from '../src/people-art.js';
import { validatePixels } from '../src/pixel-art.js';
import { encodePng } from './png.mjs';

const folder = new URL('../assets/people/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const name of Object.keys(PEOPLE).filter((look) => !PEOPLE[look].drawn)) {
  const sheet = sheetRgba(name);
  const problems = validatePixels(sheet, sheet);
  if (problems.length > 0) throw new Error(`${name}: ${problems.join('; ')}`);
  writeFileSync(new URL(`${name}.png`, folder), encodePng(sheet));
}
console.log(`wrote ${Object.values(PEOPLE).filter(({ drawn }) => !drawn).length} sheets to assets/people/`);
