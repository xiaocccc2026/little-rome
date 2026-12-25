import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_KEY, createSettings, localeFor, parseSettings } from '../src/settings.js';

const memory = (text = null) => {
  const kept = new Map(text === null ? [] : [[SETTINGS_KEY, text]]);
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
};

test('the first language is the browser\'s, English when the game does not speak it', () => {
  assert.equal(localeFor(['ja-JP', 'en']), 'ja');
  assert.equal(localeFor(['zh-CN']), 'zh-TW');
  assert.equal(localeFor(['fr-FR', 'en-GB']), 'en');
  assert.equal(localeFor(['fr-FR']), 'en');
  assert.equal(localeFor([]), 'zh-TW');
  assert.equal(localeFor(undefined), 'zh-TW');
});

test('choices are kept under one key and win over the browser', () => {
  const storage = memory();
  createSettings({ storage: () => storage, languages: ['en'] }).set({ locale: 'ja', labels: true });
  assert.deepEqual([...storage.kept.keys()], [SETTINGS_KEY]);
  const again = createSettings({ storage: () => storage, languages: ['en'] });
  assert.equal(again.get('locale'), 'ja');
  assert.equal(again.get('labels'), true);
  assert.equal(again.get('sound'), false);
});

test('broken settings give the defaults', () => {
  for (const text of ['', '{', 'null', '[]', '7', '"ja"', '{"locale":"xx","sound":"yes","labels":1,"tutorial":{"status":"on"}}']) {
    const settings = createSettings({ storage: () => memory(text), languages: ['ja'] });
    assert.deepEqual(['locale', 'sound', 'labels', 'tutorial'].map(settings.get), ['ja', false, false, null], text);
  }
  assert.deepEqual(parseSettings('{"locale":"xx","sound":true,"other":1}'), { sound: true });
});

test('two pages do not undo each other (#108)', () => {
  const storage = memory();
  const open = () => createSettings({ storage: () => storage, languages: ['en'] });
  const [one, two] = [open(), open()];
  one.set({ badges: { well: 100 }, starts: true });
  two.set({ badges: { arch: 300, well: 200 } });
  one.set({ music: true });
  assert.deepEqual(open().get('badges'), { well: 100, arch: 300 });
  assert.deepEqual([open().get('starts'), open().get('music'), two.get('starts')], [true, true, true]);
  // What could not be written is not lost to what lies there.
  const full = createSettings({ storage: () => ({ getItem: () => '{"sound":false}', setItem: () => { throw new Error('full'); } }) });
  full.set({ sound: true });
  full.set({ music: true });
  assert.deepEqual([full.get('sound'), full.get('music')], [true, true]);
});

test('a browser that refuses storage still opens the game', () => {
  const blocked = createSettings({ storage: () => { throw new Error('denied'); }, languages: ['en'] });
  assert.equal(blocked.get('locale'), 'en');
  blocked.set({ locale: 'ja' });
  assert.equal(blocked.get('locale'), 'ja');
  const full = createSettings({ storage: () => ({ getItem: () => null, setItem: () => { throw new Error('full'); } }), languages: [] });
  full.set({ sound: true });
  assert.equal(full.get('sound'), true);
});

test('buttons are big enough for a thumb on a touch screen (#120)', async () => {
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /:root\.touch \{ --tap: 44px; \}/);
  assert.match(page, /button, select \{\s*min-height: var\(--tap\);/);
  assert.match(page, /pointer: coarse/);
});

test('large text and the battery saver are kept, and off to begin with (#127)', () => {
  const kept = {};
  const storage = () => ({ getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } });
  const first = createSettings({ storage });
  assert.deepEqual([first.get('bigText'), first.get('saver')], [false, false]);
  first.set({ bigText: true, saver: true });
  const later = createSettings({ storage });
  assert.deepEqual([later.get('bigText'), later.get('saver')], [true, true]);
});
