import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const html = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');
const locales = ['zh-TW', 'en', 'ja'];

function readTranslations() {
  const match = html.match(/const translations = (\{[\s\S]*?\n    \});/);
  assert.ok(match, 'index.html should define the translations table');
  return runInNewContext(`(${match[1]})`);
}

test('index.html translation locales have identical keys', () => {
  const translations = readTranslations();
  const expectedLocales = [...locales].sort();
  assert.deepEqual(Object.keys(translations).sort(), expectedLocales);

  const expectedKeys = Object.keys(translations[locales[0]]).sort();
  for (const locale of locales.slice(1)) {
    assert.deepEqual(
      Object.keys(translations[locale]).sort(),
      expectedKeys,
      `${locale} should contain exactly the same keys as ${locales[0]}`
    );
  }
});

test('index.html translation values are non-empty strings', () => {
  const translations = readTranslations();

  for (const locale of locales) {
    for (const [key, value] of Object.entries(translations[locale])) {
      assert.equal(typeof value, 'string', `${locale}.${key} should be a string`);
      assert.notEqual(value.trim(), '', `${locale}.${key} should not be empty`);
    }
  }
});

test('APP_VERSION matches the version displayed by #version', () => {
  const appVersion = html.match(/const APP_VERSION = '([^']+)';/);
  const displayedVersion = html.match(/<span id="version">([^<]*)<\/span>/);

  assert.ok(appVersion, 'index.html should define APP_VERSION');
  assert.ok(displayedVersion, 'index.html should display #version');
  assert.equal(displayedVersion[1], `v${appVersion[1]}`);
});
