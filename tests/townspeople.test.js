import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { artFor } from '../src/city-art.js';
import { CHAINS } from '../src/chains.js';
import { createGameState } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { PEOPLE_NAMES } from '../src/people-names.js';
import { personText } from '../src/people-talk.js';
import { CARTS, STROLLERS } from '../src/street-life.js';
import { citizenOf, citizens, nameOf } from '../src/townspeople.js';
import { playCity } from './play-city.mjs';

const everyone = (city) => STROLLERS.map((_, index) => citizenOf(city, index));
const grown = playCity({ years: 2 }).city;
const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
const words = (locale) => {
  const t = (key) => translations[locale][key];
  return { t, locale, fill: (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]) };
};

test('everyone lives in a home that stands and has people in it', () => {
  for (const city of [createGameState(), grown]) {
    for (const { home } of everyone(city)) {
      assert.ok(city.residences.includes(home));
      assert.ok(home.residents > 0);
    }
  }
});

test('everyone works at a building that stands and has workers', () => {
  let working = 0;
  for (const city of [createGameState(), grown]) {
    for (const { job } of everyone(city)) {
      if (job.is !== 'work') continue;
      working += 1;
      const places = city.buildings.filter(({ kind }) => kind === job.at);
      assert.ok(places.some((building) => building.complete !== false && (!building.public || building.workersAssigned > 0)), job.at);
    }
  }
  assert.ok(working >= 8, `${working} with work`);
});

test('nobody works at the arch, a statue or a well (#108)', () => {
  const city = reopened(grown);
  city.population = 0; // so nobody is out of work
  city.buildings = city.buildings.filter((building) => building.public || building.jobs === 0);
  city.buildings.forEach((building) => { building.workersAssigned = 0; });
  for (const kind of ['arch', 'statue', 'well']) city.buildings.push({ kind, x: 5, y: 5, jobs: 0 });
  assert.ok(everyone(city).every(({ job }) => job.is !== 'work'));
  // With one real place among them, that is where they all go.
  city.buildings.push({ kind: 'workshop', x: 17, y: 8, jobs: 10 });
  const at = everyone(city).filter(({ job }) => job.is === 'work').map(({ job }) => job.at);
  assert.ok(at.length > 0 && at.every((kind) => kind === 'workshop'), at.join());
});

test('the same person after opening the city again; nobody shares a name', () => {
  assert.deepEqual(everyone(reopened(grown)), everyone(grown));
  assert.equal(new Set(citizens().map(({ name }) => name.en)).size, citizens().length);
  for (const list of Object.values(PEOPLE_NAMES)) {
    for (const locale of ['zh-TW', 'en', 'ja']) assert.equal(new Set(list.map((name) => name[locale])).size, list.length);
  }
});

test('guards and visitors never carry the name of one of the twelve', () => {
  const taken = new Set(citizens().map(({ name }) => name.en));
  for (let index = 0; index < 60; index += 1) {
    for (const look of ['man', 'woman-teal']) assert.ok(!taken.has(nameOf(look, index, 5).en));
  }
});

test('growing the city moves nobody', () => {
  const start = createGameState();
  // Only marriage does (#114).
  const wed = new Set(grown.stories.families.couples.map(({ b }) => b));
  const homes = (city) => everyone(city).map(({ home, moved, name }) => [home.x, home.y, moved, name.en]).filter((_, index) => !wed.has(index));
  assert.deepEqual(homes(grown), homes(start));
});

test('with their home gone they keep the name, live elsewhere and say so', () => {
  const city = reopened(grown);
  const before = citizenOf(city, 4);
  const others = everyone(city).map(({ home }) => home);
  city.residences = city.residences.filter((home) => home !== before.home);
  const after = citizenOf(city, 4);
  assert.equal(after.name, before.name);
  assert.ok(after.moved && city.residences.includes(after.home) && after.home.residents > 0);
  assert.deepEqual(citizenOf(reopened(city), 4), after);
  everyone(city).forEach(({ home }, index) => {
    if (others[index] !== before.home) assert.equal(home, others[index]);
  });
  city.residences = [];
  assert.equal(citizenOf(city, 4), null);
});

test('children go to school only when one is open near their home', () => {
  const child = STROLLERS.findIndex(({ look }) => look === 'child-orange');
  const city = createGameState();
  assert.equal(citizenOf(city, child).job.is, 'child');
  const { home } = citizenOf(city, child);
  city.buildings.push({ kind: 'school', x: home.x + 2, y: home.y + 2, public: true, workersRequired: 10, workersAssigned: 10 });
  assert.equal(citizenOf(city, child).job.is, 'pupil');
});

test('every kind of person has a card without gaps in three languages', () => {
  const home = grown.residences[0];
  const people = [
    ...STROLLERS.map((_, index) => ({ is: 'citizen', index, to: [5, 6] })),
    { is: 'immigrant', home }, { is: 'soldier', at: [16, 5] }, { is: 'prefect', index: 0 },
    { is: 'reveller', index: 1, look: 'woman-teal', festival: 'floralia' },
    ...CARTS.flatMap((_, index) => [{ is: 'cart', index, loaded: true }, { is: 'cart', index, loaded: false }]),
    ...CHAINS.flatMap(({ good, raw, workshop }) => [
      { is: 'cart', good, loaded: true, to: 'warehouse' }, { is: 'cart', good: raw, loaded: true, to: workshop }]),
    ...grown.buildings.filter((building) => building.public).map((facility) => ({ is: 'recruiter', facility })),
    ...['road', 'housing', 'farm', 'vegetable-farm', 'school', 'well', 'prefecture'].map((kind) => ({ is: 'builder', kind, arrived: true }))
  ];
  for (const locale of ['zh-TW', 'en', 'ja']) {
    for (const who of people) {
      const text = personText(grown, who, words(locale));
      assert.doesNotMatch(text, /undefined|null|\{/, `${locale} ${JSON.stringify(who)}: ${text}`);
      assert.ok(text.includes('\n'));
    }
    for (const kind of new Set(grown.buildings.map((building) => building.kind).filter((item) => item !== 'well'))) {
      assert.ok(translations[locale][`job_${kind}`], `${locale} job_${kind} (${artFor({ kind, complete: true })})`);
    }
  }
});
