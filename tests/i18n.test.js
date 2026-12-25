import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { counted, translations, withCommas } from '../src/i18n.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const mainJs = readFileSync(path.join(here, '..', 'src', 'main.js'), 'utf8');
const indexHtml = readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const locales = ['zh-TW', 'en', 'ja'];

test('src/i18n.js translation locales have identical keys', () => {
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

test('src/i18n.js translation values are non-empty strings', () => {
  for (const locale of locales) {
    for (const [key, value] of Object.entries(translations[locale])) {
      assert.equal(typeof value, 'string', `${locale}.${key} should be a string`);
      assert.notEqual(value.trim(), '', `${locale}.${key} should not be empty`);
    }
  }
});

test('APP_VERSION matches the version displayed by #version', () => {
  const appVersion = mainJs.match(/const APP_VERSION = '([^']+)';/);
  const displayedVersion = indexHtml.match(/<span id="version">([^<]*)<\/span>/);

  assert.ok(appVersion, 'src/main.js should define APP_VERSION');
  assert.ok(displayedVersion, 'index.html should display #version');
  assert.equal(displayedVersion[1], `v${appVersion[1]}`);
});

test('the three languages fill in the same values', () => {
  const holes = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
  for (const [key, text] of Object.entries(translations['zh-TW'])) {
    for (const locale of ['en', 'ja']) assert.deepEqual(holes(translations[locale][key]), holes(text), `${locale}.${key}`);
  }
});

test('buttons named in the texts exist in that language', () => {
  for (const locale of locales) {
    const words = translations[locale];
    for (const [text, ...names] of [
      ['tutorText_advisor', 'advisors'], ['tutorText_house', 'orders', 'label_housing', 'orderConfirm'],
      ['tutorText_spot', 'label_housing', 'orderAnother', 'orderCancel'], ['spotHint', 'orderAnother'], ['districtHint', 'orderConfirm']
    ]) {
      for (const name of names) assert.ok(words[text].includes(words[name]), `${locale}.${text} should say ${words[name]}`);
    }
  }
});

test('one of something is singular in English', () => {
  for (const [text, wanted] of [
    ['1 homes are waiting for Wine.', '1 home is waiting for Wine.'], ['1 homes block the street', '1 home blocks the street'],
    ['The next ship docks in 1 days.', 'The next ship docks in 1 day.'], ['Food lasts about 1 more months.', 'Food lasts about 1 more month.'],
    ['1,001 people and 21 days', '1,001 people and 21 days'], ['1 people move next door', '1 person moves next door']
  ]) assert.equal(counted('en', text), wanted);
  assert.equal(counted('zh-TW', '1 間住宅'), '1 間住宅');
});

test('the advisor names what to buy, wheat as well as marble', () => {
  for (const locale of locales) {
    const { adviceTrade, good_marble: marble } = translations[locale];
    assert.ok(adviceTrade.includes('{good}') && !adviceTrade.includes(marble), `${locale}: ${adviceTrade}`);
  }
});

test('句子裡的大數字有千分號，年份沒有', () => {
  assert.equal(withCommas('target', 6000), '6,000');
  assert.equal(withCommas('now', 999), 999);
  assert.equal(withCommas('year', 1001), 1001);
  assert.equal(withCommas('amount', '2,450'), '2,450');
});
