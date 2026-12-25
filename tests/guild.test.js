import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameState } from '../src/game-state.js';
import { CRAFTS, CRAFT_IDS, beginCraft, craftOf, guildDay, isGuild, isOpen, refusal, startingGuild } from '../src/guild.js';

const withSchools = () => {
  const city = createGameState();
  city.denarii = 5000;
  for (const kind of ['school', 'library']) city.buildings.push({ kind, x: 9, y: 9, public: true, workersRequired: 10, workersAssigned: 10 });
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
  assert.equal(poor.guild, undefined);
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
