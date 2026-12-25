import test from 'node:test';
import assert from 'node:assert/strict';
import { CityCodeError, LEFT_OUT, MOST, canShareCode, checksum, decodeCity, encodeCity } from '../src/city-code.js';
import { serializeCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { SCENARIO_IDS } from '../src/scenarios.js';
import { playCity } from './play-city.mjs';

const unreadable = (code) => assert.rejects(() => decodeCity(code), (error) => error instanceof CityCodeError && error.reason === 'unreadable');
// Packs anything the way a real code is packed.
async function pack(text) {
  const bytes = new TextEncoder().encode(text);
  const packed = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
  return `LR1.${Buffer.from(packed).toString('base64url')}.${checksum(bytes)}`;
}
const kept = (city) => {
  const state = serializeCity(city);
  for (const key of [...LEFT_OUT, 'paused', 'speedScale', 'elapsedGameSeconds']) delete state[key];
  return state;
};

test('三種開局玩一年，變成碼再打開，是同一座城', async () => {
  for (const scenario of SCENARIO_IDS) {
    const city = createGameState(scenario);
    playCity({ years: 1, city });
    city.name = '小城 Città 町';
    const code = await encodeCity(city);
    assert.match(code, /^LR1\.[\w-]+\.[0-9a-f]{8}$/);
    assert.ok(code.length < 8000, `${scenario}: ${code.length}`);
    const opened = await decodeCity(code);
    assert.equal(opened.scenario, scenario);
    assert.equal(opened.population, city.population);
    assert.deepEqual(kept(opened), kept(city));
    playCity({ years: 0.1, city: opened }); // and the days go on
    assert.equal(await encodeCity(await decodeCity(code)), code);
  }
});

test('人的故事、小報和請願留在原本玩家那裡', async () => {
  const city = createGameState();
  playCity({ years: 1, city });
  city.petitions.asked = ['only-mine'];
  const opened = await decodeCity(await encodeCity(city));
  assert.deepEqual(opened.petitions.asked, []);
  assert.equal(opened.chronicle, null);
  assert.deepEqual(city.petitions.asked, ['only-mine']); // the city itself is not touched
});

test('聊天軟體斷行、前後多空白，照樣讀得到', async () => {
  const code = await encodeCity(createGameState());
  const opened = await decodeCity(`  ${code.replace(/(.{70})/g, '$1\n')} \n`);
  assert.equal(opened.population, createGameState().population);
});

test('少字、多字、改字都讀不到', async () => {
  const code = await encodeCity(createGameState());
  await unreadable(code.slice(0, -1));
  await unreadable(code.slice(1));
  await unreadable(`${code}a`);
  for (let at = 4; at < code.length; at += Math.ceil(code.length / 60)) {
    const other = code[at] === 'A' ? 'B' : 'A';
    await unreadable(code.slice(0, at) + code.slice(at + 1));
    // A dot replaced or a letter changed: never a different city.
    await unreadable(code.slice(0, at) + other + code.slice(at + 1));
  }
});

test('不是城市碼的東西讀不到', async () => {
  for (const input of [undefined, null, 7, {}, '', 'LR1..', 'LR1.!!!!.00000000', '從前有一座小城。'.repeat(500), 'x'.repeat(MOST.code * 3)]) await unreadable(input);
  for (const text of ['', 'null', '[]', '{}', '"city"', '{"funds":1,"population":5}', '{"residences":[]}']) await unreadable(await pack(text));
  const state = serializeCity(createGameState());
  await unreadable(await pack(JSON.stringify({ ...state, residences: undefined })));
  await unreadable(await pack(JSON.stringify({ ...state, buildings: [{ kind: 'castle', x: 1, y: 1 }] })));
  await unreadable(await pack(JSON.stringify({ ...state, denarii: 'many' })));
});

test('壓得很小、解開很大的碼會停下來', async () => {
  const bomb = await pack(' '.repeat(MOST.city + 1));
  assert.ok(bomb.length < MOST.code);
  await unreadable(bomb);
});

test('更新版本的碼說得出是太新', async () => {
  const code = await encodeCity(createGameState());
  await assert.rejects(() => decodeCity(code.replace('LR1.', 'LR2.')), (error) => error.reason === 'newer');
});

test('沒有壓縮功能的瀏覽器先問得出來', () => {
  assert.equal(canShareCode(), true);
  assert.equal(canShareCode({}), false);
  assert.equal(checksum(new TextEncoder().encode('123456789')), 'cbf43926');
});
