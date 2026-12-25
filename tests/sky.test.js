import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CITY_ART, WINTER_ART, houseArt } from '../src/city-art.js';
import { createGameState } from '../src/game-state.js';
import { dateOf } from '../src/season.js';
import { createSettings } from '../src/settings.js';
import { SKY, darknessAt, litArt, litHomes, nextSky, torchTiles, weatherOn } from '../src/sky.js';
import { decodePng } from '../tools/png.mjs';

test('day, dusk, night and dawn follow each other in real time', () => {
  assert.deepEqual([SKY.day, SKY.dusk, SKY.night, SKY.dawn], [180, 6, 45, 6]);
  const seen = [];
  let at = 0;
  for (let second = 0; second < 237; second += 1) {
    const dark = darknessAt(at);
    const now = dark === 0 ? 'day' : dark === 1 ? 'night' : at < SKY.day + SKY.dusk ? 'dusk' : 'dawn';
    if (seen.at(-1)?.[0] !== now) seen.push([now, 0]);
    seen.at(-1)[1] += 1;
    at = nextSky(at, 1);
  }
  assert.deepEqual(seen.map(([name]) => name), ['day', 'dusk', 'night', 'dawn']);
  assert.ok(Math.abs(seen[0][1] - 180) <= 1 && Math.abs(seen[2][1] - 45) <= 1);
  assert.equal(at, 0, 'and round again');
});

test('the evening waits while the ground is being painted, a night under way does not', () => {
  let at = 178;
  for (let second = 0; second < 20; second += 1) at = nextSky(at, 1, { hold: true });
  assert.equal(at, SKY.day);
  assert.equal(darknessAt(at), 0);
  assert.equal(nextSky(200, 1, { hold: true }), 201);
});

test('the weather is read off the date: the same each time, rain and snow in their seasons', () => {
  const days = { spring: [], summer: [], autumn: [], winter: [] };
  for (let day = 1; day <= 3600; day += 1) {
    const weather = weatherOn(day);
    assert.equal(weatherOn(day), weather);
    days[dateOf(day).season].push(weather);
  }
  const share = (season, kind) => days[season].filter((weather) => weather === kind).length / days[season].length;
  for (const season of ['spring', 'summer', 'autumn']) assert.equal(share(season, 'snow'), 0);
  assert.equal(share('winter', 'rain'), 0);
  assert.ok(share('spring', 'rain') > 0.2 && share('autumn', 'rain') > 0.2 && share('winter', 'snow') > 0.3);
  assert.ok(share('summer', 'clear') > 0.85);
  // It holds for a while instead of flickering with the days.
  const turns = Array.from({ length: 360 }, (_, day) => weatherOn(day + 1) !== weatherOn(day + 2)).filter(Boolean);
  assert.ok(turns.length <= 36);
});

test('windows light up one after the other; empty and burning houses stay dark', () => {
  const homes = Array.from({ length: 60 }, (_, x) => ({ x, y: x % 7, level: 3, residents: 5, fire: null }));
  homes[0].residents = 0;
  homes[1].fire = { until: 9 };
  let before = 0;
  for (const dark of [0, 0.25, 0.5, 0.75, 1]) {
    const lit = litHomes(homes, dark);
    assert.ok(lit.length >= before);
    before = lit.length;
  }
  assert.equal(litHomes(homes, 0).length, 0);
  assert.ok(litHomes(homes, 0.5).length < 40);
  assert.equal(litHomes(homes, 1).length, 58);
  assert.ok(!litHomes(homes, 1).includes(homes[0]) && !litHomes(homes, 1).includes(homes[1]));
});

test('torches stand on roads, apart from each other, the gates first', () => {
  const city = createGameState();
  const tiles = torchTiles(city);
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  assert.ok(tiles.length >= 4 && tiles.length <= 14);
  for (const tile of tiles) assert.ok(roads.has(String(tile)));
  tiles.forEach(([x, y], index) => tiles.slice(index + 1)
    .forEach(([a, b]) => assert.ok(Math.abs(a - x) + Math.abs(b - y) >= 4)));
  const gates = city.walls.filter(({ kind }) => kind.startsWith('wall-gate'));
  assert.ok(gates.some((gate) => Math.abs(gate.x - tiles[0][0]) + Math.abs(gate.y - tiles[0][1]) === 1));
});

test('lit and snowy pictures fit the ones they go over', () => {
  const size = (path) => {
    const { width, height } = decodePng(readFileSync(new URL(`../assets/${path}`, import.meta.url)));
    return [width, height];
  };
  for (let level = 0; level <= 7; level += 1) {
    for (let x = 0; x < 12; x += 1) {
      const art = houseArt({ level, x, y: 3, fire: null });
      assert.deepEqual(size(`sky/${litArt(art)}.png`), size(`buildings/${art}.png`), art);
    }
  }
  assert.deepEqual(readdirSync(new URL('../assets/winter/', import.meta.url)).map((name) => name.replace('-winter.png', '')).sort(), [...WINTER_ART].sort());
  for (const art of WINTER_ART) {
    assert.ok(CITY_ART[art], art);
    assert.deepEqual(size(`winter/${art}-winter.png`), size(`buildings/${art}.png`), art);
  }
  assert.ok(existsSync(new URL('../assets/sky/torch.png', import.meta.url)));
});

test('nights and weather are on, unless the system asks for less movement or the player turned them off', () => {
  const kept = new Map();
  const storage = () => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) });
  assert.deepEqual(['night', 'weather'].map(createSettings({ storage }).get), [true, true]);
  const calm = createSettings({ storage, calm: true });
  assert.deepEqual([calm.get('night'), calm.get('weather')], [true, false]);
  calm.set({ weather: true, night: false });
  const again = createSettings({ storage, calm: true });
  assert.deepEqual([again.get('night'), again.get('weather')], [false, true]);
});
