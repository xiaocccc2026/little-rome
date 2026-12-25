import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const assets = new URL('../assets/', import.meta.url);

test('every picture has a line in assets/CREDITS.md', () => {
  const credits = readFileSync(new URL('CREDITS.md', assets), 'utf8');
  for (const folder of readdirSync(assets, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    for (const file of readdirSync(new URL(`${folder.name}/`, assets))) {
      assert.ok(credits.includes(`| \`${folder.name}/${file}\` |`), `${folder.name}/${file} is not credited`);
    }
  }
});
