import test from 'node:test';
import assert from 'node:assert/strict';
import { findOrders, hasWords } from '../src/find-order.js';
import { ORDER_KINDS } from '../src/orders.js';
import { translations } from '../src/i18n.js';

const find = (text) => findOrders(text, ORDER_KINDS, translations);

test('every order has words to be found by', () => {
  assert.deepEqual(ORDER_KINDS.filter((kind) => !hasWords(kind)), []);
});

test('its own name finds a building first, in every language', () => {
  for (const words of Object.values(translations)) {
    for (const kind of ORDER_KINDS) assert.ok(find(words[`label_${kind}`]).found.includes(kind), `${kind} ${words[`label_${kind}`]}`);
  }
  assert.equal(find('水井').found[0], 'well');
});

test('water and food find what gives them', () => {
  for (const word of ['水', 'water']) for (const kind of ['well', 'fountain', 'aqueduct']) assert.ok(find(word).found.includes(kind), `${word} ${kind}`);
  for (const word of ['吃', 'food', '食べ物']) for (const kind of ['farm', 'vegetable-farm']) assert.ok(find(word).found.includes(kind), `${word} ${kind}`);
});

test('capitals, spaces and full-width letters make no difference', () => {
  assert.deepEqual(find(' WELL '), find('well'));
  assert.deepEqual(find('ｗｅｌｌ'), find('well'));
});

test('nothing typed finds nothing; no match gives the three nearest', () => {
  assert.deepEqual(find('  '), { found: [], near: [] });
  const { found, near } = find('學院');
  assert.deepEqual(found, []);
  assert.equal(near.length, 3);
  assert.equal(near[0], 'school');
});
