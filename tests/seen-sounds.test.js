import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECT_NAMES } from '../src/sound-kit.js';
import { SEEN, chooseSeen, seenPosition, shouldShowSeen } from '../src/seen-sounds.js';
import { parseSettings } from '../src/settings.js';
import { translations } from '../src/i18n.js';

test('every effect has a picture or is written down as heard only', () => {
  for (const name of EFFECT_NAMES) assert.ok(name in SEEN, name);
  for (const name of ['fire', 'raid', 'built', 'houseUp', 'shipIn', 'shipOut', 'noMoney']) {
    assert.ok(SEEN[name]?.icon, name);
    for (const locale of Object.keys(translations)) assert.ok(translations[locale][`seen_${name}`], `${locale} ${name}`);
  }
});

test('eight directions all land inside the safe rectangle', () => {
  const safe = { left: 30, top: 90, right: 330, bottom: 520 };
  for (const [x, y] of [[180, -500], [900, -500], [900, 300], [900, 1200], [180, 1200], [-500, 1200], [-500, 300], [-500, -500]]) {
    const at = seenPosition({ x, y }, safe);
    assert.ok(at.x >= safe.left && at.x <= safe.right && at.y >= safe.top && at.y <= safe.bottom, `${x},${y}`);
    assert.equal(at.inside, false);
  }
  assert.deepEqual(seenPosition({ x: 180, y: 300 }, safe), { x: 180, y: 244, inside: true });
  assert.deepEqual(seenPosition(null, safe), { x: 330, y: 520, inside: false });
});

test('at most three, fire and bandits first', () => {
  const items = ['built', 'shipIn', 'houseUp', 'raid', 'fire'].map((name, at) => ({ name, at }));
  assert.deepEqual(chooseSeen(items).map(({ name }) => name), ['fire', 'raid', 'shipIn']);
});

test('auto shows only while effects are off; the choice is kept', () => {
  assert.equal(shouldShowSeen('auto', false), true);
  assert.equal(shouldShowSeen('auto', true), false);
  assert.equal(shouldShowSeen('on', true), true);
  assert.equal(shouldShowSeen('off', false), false);
  assert.equal(parseSettings('{"seenSounds":"on"}').seenSounds, 'on');
  assert.equal(parseSettings('{"seenSounds":"loud"}').seenSounds, undefined);
});
