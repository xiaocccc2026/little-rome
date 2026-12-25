import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildingOf, createGameState, settleCityMonth, immigrationOutlook } from '../src/game-state.js';
import { settleMonth } from '../src/economy.js';

const here = path.dirname(fileURLToPath(import.meta.url));

test('main.js imports the warehouse, economy (via game-state) and migration modules', () => {
  const main = readFileSync(path.join(here, '..', 'src', 'main.js'), 'utf8');
  assert.match(main, /from '\.\/warehouse-stock\.js'/);
  assert.match(main, /from '\.\/game-state\.js'/);
  assert.match(main, /from '\.\/migration\.js'/);
  const gameState = readFileSync(path.join(here, '..', 'src', 'game-state.js'), 'utf8');
  assert.match(gameState, /from '\.\/economy\.js'/);
  const index = readFileSync(path.join(here, '..', 'index.html'), 'utf8');
  assert.match(index, /<script type="module" src="src\/main\.js\?v=[\d.]+"><\/script>/);
  assert.doesNotMatch(index, /chooseImmigrantHome|advanceWarehouseStock|settleMonth/);
});

test('main.js and everything it imports are versioned with APP_VERSION', () => {
  const root = path.join(here, '..');
  const main = readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  const version = main.match(/const APP_VERSION = '([\d.]+)'/)?.[1];
  assert.ok(version, 'main.js should declare APP_VERSION');
  const index = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(
    index.includes(`<script type="module" src="src/main.js?v=${version}"></script>`),
    'index.html should load main.js with ?v=APP_VERSION',
  );
  const importMap = JSON.parse(
    index.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1] ?? '{}',
  ).imports ?? {};
  // Walk the import graph from main.js: every module the browser loads
  // must be remapped to its ?v=APP_VERSION address, or a cached old copy
  // could pair with a fresh main.js and break on a missing export.
  const seen = new Set();
  const queue = ['main.js'];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const source = readFileSync(path.join(root, 'src', file), 'utf8');
    for (const [, specifier] of source.matchAll(/from '(\.\/[^']+\.js)'/g)) {
      const target = specifier.slice(2);
      assert.equal(
        importMap[`./src/${target}`],
        `./src/${target}?v=${version}`,
        `${file} imports ${specifier}: import map must version it with APP_VERSION`,
      );
      queue.push(target);
    }
  }
  assert.ok(seen.size > 1, 'import graph walk should reach beyond main.js');
});

test('monthly settlement moves denarii by exactly what settleMonth computes', () => {
  const city = createGameState();
  const residences = [{ level: 1, population: 186 }];
  const expected = settleMonth({
    balance: city.denarii,
    deficitMonths: 0,
    taxRate: city.taxRatePercent,
    residences,
    maintenance: { roadCount: 70, publicBuildings: [{ monthlyMaintenance: 2 }, { monthlyMaintenance: 2 }] }
  });
  const before = city.denarii;
  const result = settleCityMonth(city, {
    residences,
    roadCount: 70,
    publicBuildings: [{ monthlyMaintenance: 2 }, { monthlyMaintenance: 2 }]
  });
  assert.equal(result.netIncome, expected.netIncome);
  assert.equal(city.denarii, Math.round(expected.balance));
  assert.notEqual(city.denarii, before);
});

test('food stock falls when the city outgrows its farms', () => {
  const city = createGameState();
  city.population = 5000;
  const before = city.foodStock;
  settleCityMonth(city, {});
  assert.ok(city.foodStock < before);
});

test('immigration outlook is positive for the starting city and stops with no vacant housing', () => {
  const city = createGameState();
  assert.ok(immigrationOutlook(city, { vacantHousing: 654, facilityJobs: 14 }).migration > 0);
  const full = createGameState();
  full.population = 840;
  full.foodStock = 0;
  assert.ok(immigrationOutlook(full, { vacantHousing: 0, facilityJobs: 14 }).migration <= 0);
});

test('the city layout lives in the state: roads, residences, buildings', () => {
  const city = createGameState();
  // Road network: town grid plus the bridge column to Rome.
  assert.equal(city.roads.length, 59);
  const roadKeys = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  assert.equal(roadKeys.size, city.roads.length, 'no duplicate road tiles');
  for (let y = 3; y <= 22; y += 1) assert.ok(roadKeys.has(`19,${y}`), `bridge road 19,${y}`);
  // Residences: 40 plots, nine occupied.
  assert.equal(city.residences.length, 40);
  assert.equal(city.residences.filter((home) => home.residents > 0).length, 9);
  assert.ok(city.residences.every((home) => home.capacity === 28 && home.level === 1));
  // Buildings: two public, market still a construction site, dock by the river.
  assert.deepEqual(
    city.buildings.filter((b) => b.public).map((b) => b.kind),
    ['temple', 'theater']
  );
  assert.equal(buildingOf(city, 'market').complete, false);
  assert.deepEqual(buildingOf(city, 'dock'), { kind: 'dock', x: 12, y: 13 });
  // Two fresh cities do not share layout objects.
  const other = createGameState();
  other.residences[0].residents = 0;
  assert.notEqual(city.residences[0].residents, 0);
});

test('every starting building sits at its original city coordinates', () => {
  const city = createGameState();
  // City coordinates; the screen's iso x is city x + 4, so the wheat
  // farm drawn at screen (22, 0) is city (18, 0), not (18, -4).
  const expected = {
    temple: [2, 2],
    theater: [-2, 5],
    granary: [7, 2],
    warehouse: [3, 9],
    workshop: [17, 8],
    dock: [12, 13],
    market: [11, 8],
    'wheat-farm': [18, 0],
    vineyard: [-7, 10]
  };
  assert.equal(city.buildings.length, Object.keys(expected).length);
  for (const [kind, [x, y]] of Object.entries(expected)) {
    const building = buildingOf(city, kind);
    assert.ok(building, `${kind} should exist`);
    assert.deepEqual([building.x, building.y], [x, y], `${kind} starting coordinates`);
  }
});

test('render attachments stay off the state objects', () => {
  // Labels/artwork/routes are Phaser-side; main.js keeps them in its
  // own Maps so the state stays plain, saveable data.
  const main = readFileSync(path.join(here, '..', 'src', 'main.js'), 'utf8');
  assert.doesNotMatch(main, /\b(?:house|facility)\.(?:label|artwork|route)\s*=/);
  const city = createGameState();
  assert.deepEqual(JSON.parse(JSON.stringify(city)), city);
});

test('settlement defaults read the city itself', () => {
  const city = createGameState();
  const expected = settleMonth({
    balance: city.denarii,
    deficitMonths: 0,
    taxRate: city.taxRatePercent,
    residences: city.residences.map((home) => ({ level: home.level, population: home.residents })),
    maintenance: {
      roadCount: city.roads.length,
      publicBuildings: city.buildings.filter((b) => b.public)
    }
  });
  const result = settleCityMonth(city);
  assert.equal(result.netIncome, expected.netIncome);
  assert.equal(city.denarii, Math.round(expected.balance));
});
