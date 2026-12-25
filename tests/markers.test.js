import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// A style sheet with a merge marker in it still loads and quietly loses rules.
test('no merge markers are left in the page, the code or the documents', () => {
  const root = new URL('../', import.meta.url);
  const files = ['index.html', 'sw.js', 'README.md', ...['src/', 'docs/', 'tests/'].flatMap((folder) => readdirSync(new URL(folder, root))
    .filter((name) => /\.(js|mjs|md)$/.test(name)).map((name) => folder + name))];
  for (const file of files) assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /^(<{7} |={7}$|>{7} )/m, file);
});
