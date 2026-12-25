import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TREES } from '../src/city-art.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { DECOR_COSTS, DECOR_KINDS, DECOR_LIMIT, decorOn, placeDecor, takeBackDecor } from '../src/decor.js';
import { createDecorBar } from '../src/decor-bar.js';
import { DECOR_ART, createDecorView, decorArt } from '../src/decor-view.js';
import { createGameState } from '../src/game-state.js';
import { moveBuilding, planMove } from '../src/move.js';
import { adviceFor } from '../src/guidance.js';
import { translations } from '../src/i18n.js';
import { completeProject, isInsideWalls, orderChoices, placeOrder, planAt, planOrder, takenTiles } from '../src/orders.js';
import { validatePixels } from '../src/pixel-art.js';
import { decodePng } from '../tools/png.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url));
// Every tile inside the walls where something can be put, nearest corner first.
function freeTiles(city) {
  const taken = takenTiles(city);
  TREES.forEach(({ x, y }) => taken.add(`${x},${y}`));
  const tiles = [];
  for (let x = -4; x <= 18; x += 1) {
    for (let y = -4; y <= 12; y += 1) if (isInsideWalls(city, x, y) && !taken.has(`${x},${y}`)) tiles.push([x, y]);
  }
  return tiles;
}
const fillUp = (city, count = DECOR_LIMIT) => freeTiles(city).slice(0, count)
  .forEach(([x, y], index) => assert.ok(placeDecor(city, DECOR_KINDS[index % DECOR_KINDS.length], x, y).item));

test('one goes down for its price and comes back for all of it', () => {
  const city = createGameState();
  const { denarii } = city;
  const [[x, y]] = freeTiles(city);
  for (const kind of DECOR_KINDS) {
    assert.deepEqual(placeDecor(city, kind, x, y), { item: { kind, x, y }, cost: DECOR_COSTS[kind] });
    assert.equal(city.denarii, denarii - DECOR_COSTS[kind]);
    assert.equal(decorOn(city, x, y).kind, kind);
    assert.deepEqual(placeDecor(city, kind, x, y), { reason: 'taken' }); // one to a tile
    assert.equal(takeBackDecor(city, x, y).refund, DECOR_COSTS[kind]);
    assert.equal(city.denarii, denarii);
    assert.deepEqual(city.decor, []);
  }
  assert.deepEqual(takeBackDecor(city, x, y), { items: [], refund: 0 });
  assert.throws(() => placeDecor(city, 'obelisk', x, y), RangeError);
});

test('only on free ground inside the walls', () => {
  const city = createGameState();
  const refused = (x, y, reason) => assert.deepEqual(placeDecor(city, 'flowers', x, y), { reason });
  refused(24, 10, 'inside');
  refused(city.roads[0].x, city.roads[0].y, 'taken');
  refused(city.residences[0].x, city.residences[0].y, 'taken');
  refused(1, 1, 'taken'); // the back of the temple
  const tree = TREES.find(({ x, y }) => isInsideWalls(city, x, y) && !takenTiles(city).has(`${x},${y}`));
  refused(tree.x, tree.y, 'tree');
  const { project } = placeOrder(city, planOrder(city, 'school').plan);
  refused(...project.tiles[0], 'taken');
  assert.deepEqual(city.decor, []);
});

test('there is a limit, and the money has to be there', () => {
  const city = createGameState();
  city.denarii = 10000;
  const tiles = freeTiles(city);
  assert.ok(tiles.length > DECOR_LIMIT);
  fillUp(city);
  assert.equal(city.decor.length, DECOR_LIMIT);
  assert.deepEqual(placeDecor(city, 'paving', ...tiles[DECOR_LIMIT]), { reason: 'limit' });
  takeBackDecor(city, ...tiles[0]);
  city.denarii = DECOR_COSTS.flowers - 1;
  assert.deepEqual(placeDecor(city, 'flowers', ...tiles[0]), { reason: 'noMoney' });
  assert.equal(city.denarii, DECOR_COSTS.flowers - 1);
});

test('whatever gets built takes the tile and the money comes back', () => {
  for (const kind of ['school', 'housing', 'road', 'well']) {
    const city = createGameState();
    city.denarii = 5000;
    const { plan } = kind === 'road' ? planAt(city, 'road', ...orderChoices(city, 'road')
      .find(({ tiles }) => tiles.every(([x, y]) => isInsideWalls(city, x, y))).tiles[0]) : planOrder(city, kind);
    const spare = freeTiles(city).find(([x, y]) => !plan.tiles.some(([a, b]) => a === x && b === y));
    const planted = plan.tiles.filter(([x, y]) => placeDecor(city, 'cypress', x, y).item); // not where a tree is
    assert.ok(planted.length > 0);
    placeDecor(city, 'bench-x', ...spare);
    assert.ok(planAt(city, kind, plan.x, plan.y).plan, `${kind}: the ground still counts as free`);
    const { project } = placeOrder(city, plan);
    assert.deepEqual(city.decor, [{ kind: 'bench-x', x: spare[0], y: spare[1] }], kind);
    assert.equal(city.denarii, 5000 - plan.cost - DECOR_COSTS['bench-x'], kind);
    completeProject(city, project);
    assert.equal(city.decor.length, 1);
  }
});

test('a wall and an aqueduct take their tiles too', () => {
  for (const [start, kind] of [['frontier', 'city-wall'], ['road', 'aqueduct']]) {
    const city = createGameState(start);
    city.denarii = 50000;
    const { plan } = planOrder(city, kind);
    const tiles = [...plan.tiles, ...(plan.streets ?? [])].filter(([x, y]) => placeDecor(city, 'flowers', x, y).item);
    if (kind === 'aqueduct') assert.ok(tiles.length > 0);
    const before = city.denarii;
    const { project } = placeOrder(city, plan);
    assert.ok(project, kind);
    assert.deepEqual(city.decor, []);
    assert.equal(city.denarii, before - plan.cost + tiles.length * DECOR_COSTS.flowers);
  }
});

test('saved and loaded, and saves from before have none', () => {
  const city = createGameState();
  fillUp(city, 12);
  const saved = serializeCity(city);
  assert.deepEqual(restoreCity(saved).decor, city.decor);
  assert.equal(restoreCity(saved).denarii, city.denarii);
  const { decor, ...old } = saved;
  assert.equal(decor.length, 12);
  assert.deepEqual(restoreCity(old).decor, []);
  assert.deepEqual(restoreCity({ funds: 900, population: 186 }).decor, []);
  const many = Array.from({ length: DECOR_LIMIT + 1 }, (_, x) => ({ kind: 'paving', x, y: 0 }));
  for (const bad of [null, {}, [null], [{ kind: 'obelisk', x: 1, y: 1 }], [{ kind: 'toString', x: 1, y: 1 }], [{ kind: 'flowers', x: 1.5, y: 1 }],
    [{ kind: 'flowers', x: 1, y: 1 }, { kind: 'paving', x: 1, y: 1 }], many]) {
    assert.throws(() => restoreCity({ ...saved, decor: bad }), /decor/);
  }
});

test('the advisor and the choice of ground do not see them', () => {
  for (const start of ['road', 'port', 'frontier']) {
    const bare = createGameState(start);
    bare.denarii = 3000;
    const full = createGameState(start);
    full.denarii = 5000;
    fillUp(full);
    full.denarii = 3000;
    assert.deepEqual(takenTiles(full), takenTiles(bare));
    assert.deepEqual(adviceFor(full), adviceFor(bare));
    for (const kind of ['road', 'housing', 'school', 'well', 'farm', 'arch', 'district-north', 'aqueduct']) {
      assert.deepEqual(planOrder(full, kind), planOrder(bare, kind), `${start} ${kind}`);
    }
  }
});

test('the pictures: palette colours, sizes and anchors as drawn', () => {
  const drawn = JSON.parse(read('../docs/art/pixel-sample/decor.json'));
  assert.deepEqual(readdirSync(new URL('../assets/decor/', import.meta.url)).sort(), Object.keys(DECOR_ART).map((art) => `${art}.png`).sort());
  assert.deepEqual(Object.fromEntries(Object.entries(drawn).map(([art, { anchor }]) => [art, anchor])), DECOR_ART);
  for (const [art, { size: [width, height] }] of Object.entries(drawn)) {
    assert.deepEqual(validatePixels(decodePng(read(`../assets/decor/${art}.png`)), { width, height }), [], art);
  }
  // Paving is a ground tile: it covers just what a street covers.
  const [paving, road] = ['decor/paving', 'pixel/road-15'].map((name) => decodePng(read(`../assets/${name}.png`)));
  for (let at = 3; at < road.data.length; at += 4) assert.equal(paving.data[at], road.data[at]);
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const kind of ['flowers', 'bench-x', 'bench-y']) assert.ok(DECOR_ART[decorArt(kind, season)], `${kind} ${season}`);
  }
});

// A scene with just enough of Phaser in it.
function stage(city) {
  const shown = new Set();
  const look = { season: 'summer' };
  const make = (x, y, key) => {
    const sprite = { x, y, texture: { key }, depth: 0, setOrigin: () => sprite, setDepth: (depth) => Object.assign(sprite, { depth }), destroy: () => shown.delete(sprite) };
    shown.add(sprite);
    return sprite;
  };
  const scene = {
    add: { image: make }, time: { delayedCall: (_, done) => done() },
    textures: { exists: () => true, get: () => ({ getSourceImage: () => ({ width: 13, height: 35 }) }), getPixelAlpha: (x, y) => (x >= 0 && x < 13 && y >= 0 && y < 20 ? 255 : 0) }
  };
  const cityIso = (x, y) => ({ x: (x - y) * 24, y: (x + y) * 12 });
  const view = createDecorView({ scene, city, cityIso, placeArt: (art, x, y) => make(x, y, art), season: () => look.season, markDepth: 9 });
  return { view, shown, look, keys: () => [...shown].map(({ texture }) => texture.key).sort() };
}

test('the map follows the list and the season', () => {
  const city = createGameState();
  city.decor = [{ kind: 'flowers', x: 4, y: 4 }, { kind: 'cypress', x: 5, y: 4 }, { kind: 'bench-y', x: 6, y: 4 }, { kind: 'paving', x: 7, y: 4 }];
  const { view, look, keys, shown } = stage(city);
  view.update();
  assert.deepEqual(keys(), ['cypress', 'decor-bench-y', 'decor-flowers-summer']);
  assert.ok(view.isPaved(7, 4) && !view.isPaved(4, 4));
  assert.deepEqual(view.cypresses(), [{ art: 'cypress', x: 5, y: 4 }]);
  assert.ok([...shown].every(({ depth }) => depth > -1), 'photos draw what is above the ground');
  look.season = 'winter';
  view.update();
  assert.deepEqual(keys(), ['cypress', 'decor-bench-y-winter', 'decor-flowers-winter']);
  const cypress = [...shown].find(({ texture }) => texture.key === 'cypress');
  assert.equal(view.pick(cypress.x + 6, cypress.y + 3).kind, 'cypress');
  assert.equal(view.pick(cypress.x + 6, cypress.y + 3, cypress.depth + 12), null); // a house stands in front
  view.refuse(1, 1);
  city.decor = [];
  view.update();
  assert.equal(shown.size, 0);
});

test('tap after tap until the player is done', () => {
  const element = () => ({ children: [], attributes: {}, hidden: false, textContent: '', on: {},
    append(...more) { this.children.push(...more); }, replaceChildren(...more) { this.children = more; },
    setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, run) { this.on[type] = run; } });
  const keys = [];
  globalThis.document = { createElement: element, documentElement: { lang: 'en' }, addEventListener: (_, run) => keys.push(run) };
  try {
    const city = createGameState();
    const [bar, grid] = [element(), element()];
    const said = [];
    const words = translations.en;
    const decorBar = createDecorBar({
      bar, grid, city, t: (key) => words[key], fill: (key, values) => words[key].replace(/\{(\w+)\}/g, (_, name) => values[name]),
      onStart: () => decorBar.stop(), onChange: (x, y, back) => said.push(back ? 'back' : 'placed'), onRefuse: (x, y, reason) => said.push(reason)
    });
    decorBar.render();
    assert.ok(bar.hidden);
    const [one, two] = freeTiles(city).map(([x, y]) => ({ x, y }));
    assert.equal(decorBar.tap(one), false); // closed: the map goes on as ever
    grid.children[2].on.click(); // the bench
    assert.ok(decorBar.isOpen && !bar.hidden);
    const [text, turn, done] = bar.children;
    decorBar.tap(one);
    turn.on.click();
    decorBar.tap(two);
    assert.deepEqual(city.decor.map(({ kind }) => kind), ['bench-x', 'bench-y']);
    assert.match(text.textContent, /Bench ↙ · 2\/120/);
    decorBar.tap(one, { covered: true }); // a house in front of it
    decorBar.tap({ x: 99, y: 99 }, { item: city.decor[1] }); // the picture, not the tile
    decorBar.tap(one);
    decorBar.tap({ x: 24, y: 10 });
    assert.deepEqual(said, ['placed', 'placed', 'taken', 'back', 'back', 'inside']);
    assert.deepEqual(city.decor, []);
    grid.children[0].on.click();
    assert.ok(turn.hidden);
    keys.forEach((run) => run({ key: 'Escape' }));
    assert.ok(!decorBar.isOpen && bar.hidden);
    grid.children[0].on.click();
    done.on.click();
    assert.ok(!decorBar.isOpen);
  } finally {
    delete globalThis.document;
  }
});

test('every reason has words', () => {
  for (const reason of ['inside', 'taken', 'tree', 'limit', 'noMoney']) assert.ok(translations['zh-TW'][`decorNo_${reason}`], reason);
});

test('a building that moves, or comes back, takes the ground from a flower bed', () => {
  const city = createGameState();
  city.denarii = 5000;
  const home = city.residences.find((item) => planMoves(city, item).length);
  const spot = planMoves(city, home)[0];
  city.decor.push({ kind: 'flowers', x: spot.x, y: spot.y });
  const before = city.denarii;
  const done = moveBuilding(city, { building: home, ...spot });
  assert.equal(done.reason, undefined);
  assert.equal(city.decor.length, 0);
  assert.equal(city.denarii, before - spot.cost + DECOR_COSTS.flowers);
});
const planMoves = (city, building) => city.roads
  .flatMap(({ x, y }) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]])
  .map(([x, y]) => planMove(city, building, x, y)).map(({ plan }) => plan).filter(Boolean);
