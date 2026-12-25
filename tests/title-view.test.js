import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freePlace } from '../src/title-view.js';

const saved = { slot: 0 };

test('a new city goes to the first empty place', () => {
  assert.equal(freePlace([saved, null, null], 0), 1);
  assert.equal(freePlace([saved, null, saved], 2), 1);
  assert.equal(freePlace([null, saved, saved], 1), 0);
});

test('a new city never takes a place with a save, nor the open one', () => {
  assert.equal(freePlace([saved, saved, saved], 0), null);
  // The open city may not have been saved yet.
  assert.equal(freePlace([null, saved, saved], 0), null);
});

test('the opening screen is in the page from the start, and a failed load takes it away', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<main id="app" class="[^"]*\btitled\b/);
  assert.match(page, /<section id="title-screen">/);
  assert.match(page.match(/function loadFailed\(\) \{[\s\S]*?\n {4}\}/)[0], /title\.hidden = true/);
});

test('the bars under the opening screen keep their size, so the map is centred between them', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, rule] of page.matchAll(/(?:#app\.titled [^{]*|#message-bar:empty )\{([^}]*)\}/g)) assert.doesNotMatch(rule, /display: none/);
});
