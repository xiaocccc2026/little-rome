import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  BERTH, CITY_ART, CITY_ART_KEYS, QUAY, TREES, artFor, footprint, footprintCentre, houseArt, houseLook
} from '../src/city-art.js';
import { buildingOf, createGameState } from '../src/game-state.js';
import {
  PALETTE_HEX, PIXEL_TILES, groundTile, inBoxShadow, riverKind, shadePixels, validatePixels
} from '../src/pixel-art.js';
import { decodePng } from '../tools/png.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url));
const readJson = (path) => JSON.parse(read(path));
const isWater = (x, y) => riverKind(x + 4, y).startsWith('water'); // city coordinates

test('sprite sizes and anchors match the drawn art', () => {
  // Pictures from the second batch (extras) come in as tickets use them.
  const extras = ['extras/extras', 'expansion/expansion', 'grand/grand', 'guests/guests']
    .flatMap((name) => Object.entries(readJson(`../docs/art/pixel-sample/${name}.json`)))
    .filter(([key]) => Object.hasOwn(CITY_ART, key));
  const drawn = { ...readJson('../docs/art/pixel-sample/buildings.json'), ...Object.fromEntries(extras) };
  const inGame = Object.fromEntries(Object.entries(CITY_ART)
    .map(([key, { tiles, size, anchor }]) => [key, { tiles, size, anchor }]));
  assert.deepEqual(inGame, drawn);
});

test('every building PNG has the right size, palette colours only, alpha 0 or 255', () => {
  const files = readdirSync(new URL('../assets/buildings/', import.meta.url)).sort();
  assert.deepEqual(files, CITY_ART_KEYS.map((key) => `${key}.png`).sort());
  for (const key of CITY_ART_KEYS) {
    const png = decodePng(read(`../assets/buildings/${key}.png`));
    const [width, height] = CITY_ART[key]?.size ?? [png.width, png.height];
    assert.deepEqual(validatePixels(png, { width, height }), [], key);
  }
});

test('the game loads no .webp art any more', () => {
  assert.doesNotMatch(read('../src/main.js').toString(), /\.webp/);
  assert.doesNotMatch(read('../index.html').toString(), /\.webp/);
});

test('buildings and walls stand where the city plan puts them', () => {
  const layout = readJson('../docs/art/pixel-sample/layout.json');
  const city = createGameState();
  const placed = city.buildings.map((building) => {
    // The plan shows the finished market and a half-full warehouse.
    const art = artFor(
      building.kind === 'market' ? { ...building, complete: true } : building,
      { warehouseLevel: 2 }
    );
    return [art, building.x, building.y];
  });
  const sort = (list) => list.map(String).sort();
  assert.deepEqual(sort(placed), sort(layout.buildings.filter(([art]) => art !== 'ship'))); // ships come and go (#42)
  assert.deepEqual(sort(city.walls.map(({ kind, x, y }) => [kind, x, y])), sort(layout.walls));
});

test('nothing overlaps: buildings, houses, walls, trees and roads', () => {
  const city = createGameState();
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  const taken = new Map();
  const claim = (name, tiles, mayTouchRoad = false) => {
    for (const [x, y] of tiles) {
      const key = `${x},${y}`;
      assert.ok(!taken.has(key), `${name} overlaps ${taken.get(key)} at ${key}`);
      assert.ok(mayTouchRoad || !roads.has(key), `${name} blocks the road at ${key}`);
      taken.set(key, name);
    }
  };
  for (const home of city.residences) claim('house', footprint(houseArt(home), home.x, home.y));
  for (const b of city.buildings) claim(b.kind, footprint(artFor(b), b.x, b.y));
  for (const w of city.walls) claim(w.kind, [[w.x, w.y]], w.kind.startsWith('wall-gate'));
  for (const { art, x, y } of TREES) claim(art, [[x, y]]);
  for (const [key, name] of taken) {
    const [x, y] = key.split(',').map(Number);
    if (name !== 'dock') assert.ok(!isWater(x, y), `${name} stands in the river at ${key}`);
  }
});

test('the wall is closed and its two gates lead somewhere', () => {
  const city = createGameState();
  const walls = new Set(city.walls.map(({ x, y }) => `${x},${y}`));
  for (const { x, y } of city.walls) {
    const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => walls.has(`${x + dx},${y + dy}`));
    assert.equal(neighbours.length, 2, `gap in the wall at ${x},${y}`);
  }
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  const east = city.walls.find(({ kind }) => kind === 'wall-gate-y');
  for (const x of [east.x - 1, east.x, east.x + 1]) assert.ok(roads.has(`${x},${east.y}`));
  const south = city.walls.find(({ kind }) => kind === 'wall-gate-x');
  const dock = buildingOf(city, 'dock');
  const quay = footprint('dock', dock.x, dock.y);
  assert.ok(quay.some(([x]) => x === south.x), 'the south gate faces the dock');
  assert.ok(quay.some(([x, y]) => isWater(x, y)) && quay.some(([x, y]) => !isWater(x, y)),
    'the dock spans the bank');
  // The merchant ship floats beside the dock and all the way upstream (#42).
  const onDock = new Set(quay.map(String));
  for (const tile of footprint('merchant-in-full', BERTH.x, BERTH.y)) assert.ok(!onDock.has(String(tile)));
  for (let x = -30; x <= BERTH.x; x += 1) assert.ok(isWater(x, BERTH.y), `${x},${BERTH.y}`);
  for (const [x, y] of Object.values(QUAY)) assert.ok(!isWater(x, y) && !onDock.has(`${x},${y}`));
});

test('builders can reach the market by road', () => {
  const city = createGameState();
  const market = buildingOf(city, 'market');
  const [ax, ay] = market.access;
  assert.ok(city.roads.some(({ x, y }) => x === ax && y === ay));
  assert.ok(footprint('market', market.x, market.y)
    .some(([x, y]) => Math.abs(x - ax) + Math.abs(y - ay) === 1));
});

test('market and warehouse pictures follow their state', () => {
  const market = { kind: 'market', complete: false, progress: 0 };
  assert.equal(artFor(market), 'market-site-1');
  assert.equal(artFor({ ...market, progress: 30 }), 'market-site-2');
  assert.equal(artFor({ ...market, progress: 100, complete: true }), 'market');
  for (const level of [1, 2, 3]) {
    assert.equal(artFor({ kind: 'warehouse' }, { warehouseLevel: level }), `warehouse-${level}`);
  }
  assert.deepEqual(footprintCentre('temple', 2, 2), { x: 1, y: 1 });
});

test('no bare grass touches the river, not even where it steps sideways', () => {
  const kinds = new Set(PIXEL_TILES.map(({ key, kind }) =>
    (kind.endsWith('-corner') ? key : kind)));
  const corners = new Set();
  for (let x = -80; x <= 120; x += 1) {
    for (let y = 8; y <= 24; y += 1) {
      const tile = groundTile(x, y);
      assert.ok(kinds.has(tile), `no picture for ${tile}`);
      if (tile.includes('corner')) corners.add(tile);
      if (tile !== 'grass') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        assert.ok(!riverKind(x + dx, y + dy).startsWith('water'), `bare grass at ${x},${y}`);
      }
    }
  }
  assert.equal(corners.size, 16);
});

test('shadows fall to the right and stay in the palette', () => {
  const house = { x: 0, y: 0, w: 1, d: 1, height: 40 };
  assert.ok(inBoxShadow(1.5, 0.3, house));
  assert.ok(!inBoxShadow(-0.5, 0.5, house));
  assert.ok(!inBoxShadow(0.5, 1.5, house));
  assert.ok(!inBoxShadow(1.5, 0.3, { ...house, height: 0 }));
  const png = decodePng(read('../assets/pixel/road-0.png'));
  shadePixels(png, () => true);
  assert.deepEqual(validatePixels(png), []);
  assert.ok(PALETTE_HEX.size === 32);
});

test('pending pictures have footprints but no files to preload yet', async () => {
  const { PENDING_ART, artTiles, hasArt } = await import('../src/city-art.js');
  for (const [art, { tiles }] of Object.entries(PENDING_ART)) {
    assert.ok(!Object.hasOwn(CITY_ART, art), `${art} is drawn: move it into CITY_ART`);
    assert.ok(!CITY_ART_KEYS.includes(art), `${art} must not be preloaded before it exists`);
    assert.deepEqual(artTiles(art), tiles);
    assert.equal(footprint(art, 5, 5).length, tiles[0] * tiles[1]);
    assert.ok(hasArt(art));
  }
  for (const kind of ['school', 'bathhouse', 'library', 'well', 'vegetable-farm']) {
    assert.ok(Object.hasOwn(CITY_ART, artFor({ kind })), `${kind} is drawn`);
  }
  assert.equal(artFor({ kind: 'vegetable-farm' }), 'farm-vegetable');
});

test('houses of one level come in three looks, set by where they stand (#63)', () => {
  const count = { '': 0, b: 0, c: 0 };
  for (let x = -9; x <= 27; x += 1) {
    for (let y = -9; y <= 24; y += 1) {
      assert.equal(houseLook(x, y), houseLook(x, y));
      count[houseLook(x, y)] += 1;
      // The look stays while the house grows, burns and is repaired.
      for (let level = 2; level < 8; level += 1) {
        assert.equal(houseArt({ level, x, y }), `house-${level}${houseLook(x, y)}`);
        assert.ok(CITY_ART[houseArt({ level, x, y })] && CITY_ART[houseArt({ level, x, y, fire: { day: 1, until: 2 } })]);
      }
      assert.equal(houseArt({ level: 1, x, y }), 'house-1');
    }
  }
  const all = count[''] + count.b + count.c;
  for (const [look, share] of [['', 0.5], ['b', 0.3], ['c', 0.2]]) {
    assert.ok(Math.abs(count[look] / all - share) < 0.05, `${look || 'first'}: ${count[look]} of ${all}`);
  }
});

test('the starting town shows all three looks', () => {
  const seen = new Set(createGameState().residences.map(({ x, y }) => houseLook(x, y)));
  assert.equal(seen.size, 3);
});
