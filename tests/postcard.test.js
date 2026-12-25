import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardArea, cardFrame, cardWords, cleanName, fileName, fitLine } from '../src/postcard.js';
import { createGameState } from '../src/game-state.js';
import { restoreCity } from '../src/city-save.js';
import { decodePng } from '../tools/png.mjs';

// Chinese letters are as wide as the size, others about 0.6 of it.
const measure = (text, size) => [...text].reduce((sum, letter) => sum + (letter > '\u2E80' ? 1 : 0.6) * size, 0);
const FACTS = ['建城第 12 年 · 2,480 人 · 春季', 'Year 12 · 2,480 people · Autumn', '建設 12 年目 · 2,480 人 · 秋'];
const NAMES = ['', '河邊的羅馬小城真的好大喔', 'Aquae Sextia', 'WWWWWWWWWWWW', 'ながいなまえのちいさなまち', '羅馬'];

test('both cards have the size of the ticket, and their pictures fit', () => {
  assert.deepEqual(cardFrame('wide').size, [1600, 1000]);
  assert.deepEqual(cardFrame('tall').size, [1080, 1350]);
  for (const shape of ['wide', 'tall']) {
    const { width, height } = decodePng(readFileSync(new URL(`../${cardFrame(shape).art}`, import.meta.url)));
    assert.deepEqual([width * 5, height * 5], cardFrame(shape).size);
  }
});

test('every name fits in every language, on lines that do not touch', () => {
  for (const shape of ['wide', 'tall']) {
    const [x, y, width, height] = cardFrame(shape).text;
    for (const facts of FACTS) {
      for (const name of NAMES) {
        const lines = cardWords({ shape, name: cleanName(name), facts, game: 'Little Rome', measure });
        assert.equal(lines.length, name ? 3 : 2);
        const boxes = lines.map((line) => {
          const wide = measure(line.text, line.size);
          const left = line.right ? line.x - wide : line.x;
          return { left, right: left + wide, top: line.y - line.size / 2, bottom: line.y + line.size / 2 };
        });
        for (const box of boxes) {
          assert.ok(box.left >= x && box.right <= x + width && box.top >= y && box.bottom <= y + height, `${shape} ${name} ${JSON.stringify(box)}`);
        }
        boxes.forEach((a, index) => boxes.slice(index + 1).forEach((b) => assert.ok(
          a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${shape} ${name}`)));
      }
    }
  }
});

test('too long a line gets smaller, then shorter', () => {
  assert.deepEqual(fitLine('abc', { width: 1000, size: 50, smallest: 24, measure }), { text: 'abc', size: 50 });
  assert.equal(fitLine('abcdefghij', { width: 200, size: 50, smallest: 24, measure }).text, 'abcdefghij');
  const cut = fitLine('abcdefghijklmnopqrstuvwxyz', { width: 200, size: 50, smallest: 24, measure });
  assert.ok(cut.text.endsWith('…') && measure(cut.text, 24) <= 200);
});

test('pixels are only enlarged by whole numbers, and the whole city is in the picture', () => {
  const small = { left: 400, top: 200, width: 700, height: 300 };
  const large = { left: 100, top: 100, width: 1700, height: 1000 };
  for (const shape of ['wide', 'tall']) {
    for (const box of [small, large]) {
      const area = cardArea({ shape, whole: true, box, view: small });
      assert.ok(area.scale < 1 || Number.isInteger(area.scale));
      assert.ok(area.left <= box.left + 1 && area.left + area.width >= box.left + box.width - 1);
      assert.ok(area.top <= box.top + 1 && area.top + area.height >= box.top + box.height - 1);
      assert.ok(Math.abs(area.width * area.scale - cardFrame(shape).window[2]) < 1e-6);
    }
    const near = cardArea({ shape, whole: false, box: large, view: { left: 500, top: 300, width: 640, height: 400 } });
    assert.ok(Number.isInteger(near.scale) && near.scale >= 1);
    assert.ok(Math.abs(near.left + near.width / 2 - 820) <= 1);
  }
});

test('the name stays with the city, twelve letters at most; the file says nothing else', () => {
  const city = createGameState();
  assert.equal(city.name, '');
  city.name = cleanName('  a   very long city name');
  assert.equal(city.name, 'a very long ');
  assert.equal(restoreCity(JSON.parse(JSON.stringify(city))).name, city.name);
  const old = JSON.parse(JSON.stringify(createGameState()));
  delete old.name;
  assert.equal(restoreCity(old).name, '');
  assert.equal(fileName({ year: 4, season: 'spring' }), 'little-rome-4-spring.png');
});
