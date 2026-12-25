// Writes the pictures under assets/ into sw.js (#77). Run it after adding
// or removing one: node tools/offline-list.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
// assets/app/ holds the icons: the system keeps those, not the game.
export const pictures = () => readdirSync(new URL('assets/', root), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== 'app')
  .flatMap(({ name }) => readdirSync(new URL(`assets/${name}/`, root))
    .filter((file) => file.endsWith('.png')).map((file) => `assets/${name}/${file}`))
  .sort();

if (process.argv[1]?.endsWith('offline-list.mjs')) {
  const file = new URL('sw.js', root);
  const lines = pictures().map((path) => `  '${path}'`).join(',\n');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/const PICTURES = \[[^\]]*\];/, () => `const PICTURES = [\n${lines}\n];`));
}
