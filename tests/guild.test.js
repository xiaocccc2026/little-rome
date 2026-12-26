import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameState, foodPerMonth, settleCityMonth } from '../src/game-state.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { guildAdvice } from '../src/guidance.js';
import { tradePlan } from '../src/harbour.js';
import { translations } from '../src/i18n.js';
import { openRoute, routePlan } from '../src/neighbours.js';
import { advanceProject } from '../src/orders.js';
import { advanceWorkshops } from '../src/workshops.js';
import { CRAFTS, CRAFT_IDS, beginCraft, craftOf, guildDay, isGuild, isOpen, refusal, startingGuild } from '../src/guild.js';

const withSchools = () => {
  const city = createGameState();
  city.denarii = 5000;
  for (const kind of ['school', 'library']) city.buildings.push({ kind, x: 9, y: 9, public: true, workersRequired: 10, workersAssigned: 10, monthlyMaintenance: 2 });
  return city;
};
const learn = (city, id) => {
  assert.ok(beginCraft(city, id), id);
  for (let day = 1; day < CRAFTS[id].days; day += 1) assert.equal(guildDay(city), null);
  assert.equal(guildDay(city), id);
};

test('a city that never learnt anything is as it was', () => {
  const city = createGameState();
  for (const { effect } of Object.values(CRAFTS)) assert.equal(craftOf(city, effect), 1);
  assert.equal(guildDay(city), null);
  assert.equal(isOpen(city), false);
  assert.equal(refusal(city, 'mill'), 'closed');
  assert.ok(isGuild(startingGuild()));
});

test('a craft is paid once, takes its days and stays', () => {
  const city = withSchools();
  learn(city, 'mill');
  assert.equal(city.denarii, 5000 - CRAFTS.mill.cost);
  assert.deepEqual([craftOf(city, 'harvest'), craftOf(city, 'eaten')], [1.1, 1]);
  assert.equal(refusal(city, 'mill'), 'known');
  assert.equal(beginCraft(city, 'mill'), false);
});

test('one at a time, each after the one it builds on, and never on credit', () => {
  const city = withSchools();
  assert.equal(refusal(city, 'vault'), 'after');
  assert.ok(beginCraft(city, 'mortar'));
  assert.equal(refusal(city, 'mill'), 'busy');
  const poor = withSchools();
  poor.denarii = CRAFTS.mill.cost - 1;
  assert.equal(refusal(poor, 'mill'), 'money');
  assert.deepEqual(poor.guild, startingGuild()); // nothing begun, nothing paid
  assert.throws(() => refusal(city, 'gunpowder'), RangeError);
});

test('without a teacher the learning waits and nothing is lost', () => {
  const city = withSchools();
  beginCraft(city, 'kiln');
  guildDay(city);
  const { left } = city.guild.learning;
  city.buildings.at(-1).workersAssigned = 9;
  guildDay(city);
  assert.equal(city.guild.learning.left, left);
  city.buildings.at(-1).workersAssigned = 10;
  guildDay(city);
  assert.equal(city.guild.learning.left, left - 1);
});

test('all six can be learnt, and the save tells good from bad', () => {
  const city = withSchools();
  CRAFT_IDS.forEach((id) => learn(city, id));
  assert.deepEqual(city.guild.known, CRAFT_IDS);
  assert.ok(isGuild(JSON.parse(JSON.stringify(city.guild))));
  for (const bad of [
    null, {}, { known: ['moon'], learning: null }, { known: ['mill', 'mill'], learning: null }, { known: ['pickling', 'mill'], learning: null },
    { known: [], learning: { id: 'vault', left: 5 } }, { known: [], learning: { id: 'mill', left: 0 } }, { known: [], learning: { id: 'mill', left: 61 } }
  ]) assert.equal(isGuild(bad), false, JSON.stringify(bad));
});

// The wiring (#150): each gain is read where it happens, and a city that
// learnt nothing is exactly the city it was.
const knowing = (...ids) => {
  const city = withSchools();
  city.guild.known = ids;
  return city;
};
const ratio = (a, b) => Math.abs(a / b - 1) < 1e-9;

test('the mill and pickling are in the monthly food', () => {
  const plain = foodPerMonth(createGameState());
  const fed = foodPerMonth(knowing('mill', 'pickling'));
  assert.ok(ratio(fed.produced, plain.produced * 1.1), JSON.stringify([fed, plain]));
  assert.ok(ratio(fed.eaten, plain.eaten * 0.95));
});

test('the vault takes a quarter off roads and public buildings', () => {
  const plain = settleCityMonth(withSchools()).maintenance;
  const vaulted = settleCityMonth(knowing('mortar', 'vault')).maintenance;
  assert.ok(ratio(vaulted, plain * 0.75), `${vaulted} of ${plain}`);
});

test('quick mortar speeds every site by a fifth', () => {
  const site = () => ({ kind: 'housing', x: 0, y: 0, progress: 0, tiles: [[0, 0]], access: [0, 1] });
  const [plain, quick] = [site(), site()];
  advanceProject(plain, 3, 2, createGameState());
  advanceProject(quick, 3, 2, knowing('mortar'));
  assert.ok(ratio(quick.progress, plain.progress * 1.2), `${quick.progress} of ${plain.progress}`);
});

test('the great kiln is paid by the ship and by the carts', () => {
  const laden = (city) => { city.stock.pottery = 100; return city; };
  const plain = tradePlan(laden(createGameState()));
  const kiln = tradePlan(laden(knowing('kiln')));
  assert.equal(kiln.income - plain.income, Math.round(plain.income * 0.25));
  const carts = (city) => {
    city.denarii = 20000;
    openRoute(city, 'hills');
    return routePlan(city).find(({ id }) => id === 'hills').value;
  };
  assert.equal(carts(laden(createGameState())), 60); // 20 loads at 3
  assert.equal(carts(laden(knowing('kiln'))), 75);
});

test('the guild seal speeds the workshops by a fifth', () => {
  const batch = (city) => {
    advanceWorkshops(city, 1);
    return city.buildings.find(({ kind }) => kind === 'workshop').batch;
  };
  assert.equal(batch(createGameState()), 5); // six days, one gone
  assert.ok(Math.abs(batch(knowing('kiln', 'seal')) - 4.8) < 1e-9);
});

test('the save keeps the crafts; an old save knows none, a bad one is refused', () => {
  const city = knowing('mill');
  city.guild.learning = { id: 'pickling', left: 40 };
  assert.deepEqual(restoreCity(serializeCity(city)).guild, city.guild);
  const old = serializeCity(createGameState());
  delete old.guild;
  assert.deepEqual(restoreCity(old).guild, startingGuild());
  const bad = serializeCity(createGameState());
  bad.guild = { known: ['pickling'], learning: null };
  assert.throws(() => restoreCity(bad), /guild/);
});

test('the advisor mentions a craft only with money to spare', () => {
  const city = withSchools();
  city.denarii = CRAFTS.mill.cost + 1499;
  assert.equal(guildAdvice(city), null);
  city.denarii += 1;
  assert.deepEqual(guildAdvice(city), {
    key: 'guild', order: null, guild: 'mill',
    params: { craft: 'mill', cost: CRAFTS.mill.cost, days: CRAFTS.mill.days }
  });
  city.guild.learning = { id: 'mill', left: 10 };
  assert.equal(guildAdvice(city), null, 'one at a time');
  city.guild = { known: [...CRAFT_IDS], learning: null };
  assert.equal(guildAdvice(city), null, 'nothing left to learn');
});

test('every craft has its words in all three languages', () => {
  for (const words of Object.values(translations)) {
    for (const id of CRAFT_IDS) {
      assert.ok(words[`craft_${id}`] && words[`craftGain_${id}`], id);
    }
    assert.match(words.advice_guild, /\{craft\}.*\{cost\}.*\{days\}|\{days\}.*\{cost\}.*\{craft\}/);
  }
});
