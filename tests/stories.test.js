import test from 'node:test';
import assert from 'node:assert/strict';
import { startChronicle, writeIssue } from '../src/chronicle.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { advanceEvents, answerCard, cardOf } from '../src/events.js';
import { GRANARY_CAPACITY, createGameState, settleCityMonth } from '../src/game-state.js';
import { HARVEST, YIELD, harvestFactor } from '../src/harvests.js';
import { translations } from '../src/i18n.js';
import { personText } from '../src/people-talk.js';
import { ASKS, CARD_DAYS, SEEN, TAKES, boatsAt, heldBack } from '../src/river-raids.js';
import { SCENARIO_IDS } from '../src/scenarios.js';
import { dateOf } from '../src/season.js';
import { STORY_WORDS } from '../src/story-words.js';
import { warningsOf } from '../src/stories.js';
import { TOPICS, WAYS, sayingOf } from '../src/street-talk.js';
import { citizenOf } from '../src/townspeople.js';
import { playCity } from './play-city.mjs';

const LOCALES = ['zh-TW', 'en', 'ja'];
const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
const inWords = (locale) => {
  const t = (key) => translations[locale][key];
  return { t, locale, fill: (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]) };
};
const goTo = (city, day) => {
  city.gameDay = day;
  city.elapsedGameSeconds = (day - 1) * 2;
  return advanceEvents(city);
};
const big = (scenario = 'road') => {
  const city = createGameState(scenario);
  city.residences.forEach((home) => { home.residents = home.capacity; });
  city.population = city.residences.reduce((sum, { residents }) => sum + residents, 0);
  return city;
};
const stationed = (city, count) => {
  for (let index = 0; index < count; index += 1) city.buildings.push({ kind: 'prefecture', x: 30 + index, y: 3, public: true, workersRequired: 5, workersAssigned: 5, monthlyMaintenance: 1 });
  return city;
};

test('harvests: none in year one, some dry and some good, never two droughts running, the signs a month ahead', () => {
  const years = [];
  for (const seed of [3, 11, 29]) {
    const city = createGameState();
    city.events.seed = seed;
    let signs = null;
    let last = null;
    for (let day = 2; day <= 360 * 12; day += 1) {
      for (const { what } of goTo(city, day).filter((news) => news.what?.startsWith('harvest_'))) {
        const { year, yearDay } = dateOf(day);
        assert.ok(year > 1);
        if (what.endsWith('Soon')) signs = day;
        else if (!what.endsWith('Over')) {
          assert.ok(day - signs >= 30);
          assert.ok(!(what === 'harvest_dry' && last?.what === 'harvest_dry' && last.year === year - 1));
          last = { what, year };
          years.push(what);
        } else assert.ok(yearDay > HARVEST[1]);
      }
    }
  }
  for (const what of ['harvest_dry', 'harvest_good']) assert.ok(years.filter((item) => item === what).length >= 4, what);
});

test('a drought takes two harvests, whichever day the month is settled on, and never more', () => {
  for (const kind of Object.keys(YIELD)) {
    const city = createGameState();
    Object.assign(city.stories.harvest, { kind, day: 360 + HARVEST[0] + 1 });
    for (const offset of [0, 1]) {
      const hit = Array.from({ length: 12 }, (_, month) => (month + 13) * 30 + offset).filter((day) => { city.gameDay = day; return harvestFactor(city) !== 1; });
      assert.equal(hit.length, 2, `${kind} ${offset}`);
    }
    const [usual, special] = [structuredClone(city), city];
    usual.stories.harvest.kind = null;
    for (const one of [usual, special]) { one.gameDay = 360 + 211; one.foodStock = 1000; settleCityMonth(one); }
    assert.equal(Math.sign(special.foodStock - usual.foodStock), kind === 'dry' ? -1 : 1);
  }
});

test('a full granary carries a city of a thousand through a drought', () => {
  const city = big();
  city.foodStock = GRANARY_CAPACITY;
  Object.assign(city.stories.harvest, { kind: 'dry', day: 541 });
  for (const day of [571, 601]) { city.gameDay = day; settleCityMonth(city); }
  assert.ok(city.foodStock > 0);
});

test('bandits: seen a month ahead, never before the second year or in a small town, once a year at most', () => {
  for (const scenario of SCENARIO_IDS) {
    const small = createGameState(scenario);
    for (let day = 2; day <= 1440; day += 1) assert.ok(!goTo(small, day).some(({ what }) => what === 'raid_soon'), scenario);
    const city = big(scenario);
    const came = [];
    for (let day = 2; day <= 360 * 8; day += 1) {
      const news = goTo(city, day);
      if (news.some(({ what }) => what === 'raid_soon')) {
        came.push(day);
        assert.equal(dateOf(day).yearDay, SEEN);
        assert.ok(ASKS + CARD_DAYS - SEEN >= 30);
        assert.equal(warningsOf(city)[0].key, 'ahead_raid');
      }
      if (city.events.card?.type === 'raid') assert.ok(dateOf(day).yearDay >= ASKS && dateOf(day).yearDay < ASKS + CARD_DAYS);
    }
    assert.ok(came[0] > 360 && came[0] <= 720 && came.length >= 3 && came.length <= 7, `${scenario}: ${came}`);
  }
});

const raided = (city) => {
  city.events.day = city.gameDay = 500;
  city.stories.river.day = 511;
  city.events.card = { type: 'raid', until: 511 };
  return city;
};

test('walls, guards, fire stations and hired spears each hold more back', () => {
  const city = big();
  const steps = [heldBack(city), heldBack(stationed(big(), 1)), heldBack(stationed(big(), 2))];
  assert.ok(steps[0] > heldBack(big('frontier')) && steps[1] > steps[0] && steps[2] >= steps[1]);
  assert.ok(heldBack(city, true) > heldBack(city));
  assert.equal(heldBack(stationed(big(), 3), true), 1);
  assert.equal(heldBack(big('frontier')), 0);
  assert.ok(heldBack(big('frontier'), true) > 0);
});

test('they take a small part, never everything; well guarded, nothing', () => {
  for (const [make, denarii] of [[() => big('frontier'), 20000], [() => big('frontier'), 1000], [() => big(), 800], [() => big(), 0], [() => big(), -50]]) {
    const city = raided(make());
    city.denarii = denarii;
    Object.assign(city.stock, { pottery: 40, oil: 3 });
    const people = city.population;
    goTo(city, 511); // nobody answered: the free one
    assert.equal(cardOf(city), null);
    assert.ok(city.denarii >= Math.min(denarii, denarii - Math.min(TAKES.most, denarii * TAKES.money) - 1), `${denarii} -> ${city.denarii}`);
    assert.ok(city.stock.pottery >= 30 && city.stock.oil >= 2);
    assert.equal(city.population, people);
    assert.equal(city.stories.river.day, null);
  }
  const safe = raided(stationed(big(), 3));
  Object.assign(safe, { denarii: 5000 });
  const before = { ...safe.stock };
  const card = cardOf(safe);
  assert.equal(card.options.at(-1).cost, 0);
  assert.ok(card.percent < 100 && card.words === 'raid');
  const { cost } = answerCard(safe, 'hire');
  assert.equal(safe.denarii, 5000 - cost);
  assert.deepEqual(safe.stock, before);
  assert.ok(goTo(safe, 501).some(({ what }) => what === 'raid_held'));
  assert.ok(!goTo(safe, 502).some(({ what }) => what?.startsWith('raid')));
});

test('nobody is for hire when the city stops them all, also when that changes with the card open', () => {
  const city = raided(stationed(createGameState(), 3)); // a small town, well looked after
  assert.equal(heldBack(city), 1);
  assert.deepEqual(cardOf(city).options.map(({ id }) => id), ['none']);
  assert.equal(cardOf(city).words, 'raidSafe');
  assert.equal(answerCard(city, 'hire'), null);
  const { denarii, stock } = structuredClone(city);
  answerCard(city, 'none');
  assert.deepEqual([city.denarii, city.stock, city.stories.river.last.held], [denarii, stock, true]);
  const open = raided(createGameState('frontier'));
  assert.deepEqual(cardOf(open).options.map(({ id }) => id), ['hire', 'none']);
});

test('words about the bandits are true for a town without a wall', () => {
  for (const [locale, wall] of [['zh-TW', /城牆|城門/], ['en', /\bwall|\bgate/i], ['ja', /城壁|城門/]]) {
    for (const [key, text] of Object.entries(STORY_WORDS[locale]).filter(([key]) => /raid/i.test(key))) assert.doesNotMatch(text, wall, `${locale} ${key}`);
  }
});

test('saved in the middle of everything, it goes on the same; an old save has none of it', () => {
  const city = big();
  Object.assign(city.events, { seed: 5 });
  for (const day of [440, 470, 520, 560]) {
    goTo(city, day);
    const again = reopened(city);
    assert.deepEqual(again.stories, city.stories);
    const later = structuredClone(city);
    goTo(later, day + 200);
    goTo(again, day + 200);
    assert.deepEqual(again.stories, later.stories);
  }
  const old = JSON.parse(JSON.stringify(serializeCity(city)));
  delete old.stories.harvest;
  delete old.stories.river;
  assert.equal(restoreCity(old).stories.harvest.kind, null);
  for (const broken of [{ harvest: { kind: 'flood', day: 3 } }, { river: { seen: 'x' } }]) {
    const save = JSON.parse(JSON.stringify(serializeCity(city)));
    Object.assign(save.stories, broken);
    assert.throws(() => restoreCity(save), /stories/);
  }
});

test('the paper tells of the harvest and the bandits, in every language, and lets urgent news go first', () => {
  const reports = [
    ...['drySoon', 'goodSoon', 'dryOver', 'goodOver'].map((what) => ({ key: `harvest_${what}` })),
    { key: 'raid_soon' }, { key: 'raid_held', money: 0, goods: 0 }, { key: 'raid_took', money: 5, goods: 2 }
  ];
  for (const report of reports) {
    const city = createGameState();
    city.gameDay = 31;
    startChronicle(city, 1);
    city.stories[report.key.startsWith('raid') ? 'river' : 'harvest'].report = report;
    assert.equal(writeIssue(city).lines[1].key, report.key);
    assert.notEqual(writeIssue(city).lines[1].key, report.key);
    for (const locale of LOCALES) {
      const { t, fill } = inWords(locale);
      for (const variant of [0, 1, 2]) assert.ok(t(`news_${report.key}_${variant}`));
      assert.doesNotMatch(fill(report.key, { days: 35, ...report }), /undefined|\{/);
    }
  }
  for (const key of ['harvest_dry', 'harvest_good', 'ahead_raid', 'ahead_dry', 'ahead_good', 'now_dry', 'now_good', 'card_raid', 'answered_raid_hire', 'answered_raid_none']) {
    for (const locale of LOCALES) assert.ok(translations[locale][key], `${locale} ${key}`);
  }
});

test('what people say is true, theirs first, and the same for some days', () => {
  for (const topic of TOPICS) for (let way = 0; way < WAYS; way += 1) for (const locale of LOCALES) assert.ok(translations[locale][`say_${topic}_${way}`], `${locale} ${topic}`);
  const heard = (city) => new Set(Array.from({ length: 12 }, (_, index) => sayingOf(city, index, citizenOf(city, index)).split('_')[1]));
  const city = createGameState();
  assert.ok(![...heard(city)].some((topic) => ['hungry', 'fire', 'festival', 'dry', 'raidSoon', 'cold', 'arch'].includes(topic)));
  city.foodStock = 0;
  assert.ok(heard(city).has('hungry'));
  city.foodStock = 900;
  assert.ok(!heard(city).has('hungry'));
  goTo(city, 60);
  city.stories.harvest = { ...city.stories.harvest, kind: 'dry', day: 90 };
  assert.ok(heard(city).has('drySoon'));
  city.stories.families.couples = [{ a: 0, b: 1, day: 58 }];
  assert.match(sayingOf(city, 0, citizenOf(city, 0)), /^say_wedding_/);
  const [first, next] = [60, 65].map((day) => { city.events.day = day; return sayingOf(city, 4, citizenOf(city, 4)); });
  assert.equal(first, next);
});

test('years of play in every start: everybody always has something to say, and no start is ruined', () => {
  for (const scenario of SCENARIO_IDS) {
    const heard = new Set();
    const { city } = playCity({ years: 4, city: createGameState(scenario), onDay(now, day) {
      if (day % 15) return;
      for (let index = 0; index < 12; index += 1) {
        const person = citizenOf(now, index);
        if (!person) continue;
        const key = sayingOf(now, index, person);
        heard.add(key.split('_')[1]);
        assert.doesNotMatch(personText(now, { is: 'citizen', index }, inWords(LOCALES[index % 3])), /undefined|null|\{/, key);
      }
    } });
    assert.ok(heard.size >= 12, `${scenario}: ${[...heard]}`);
    assert.ok(city.population > 300 && city.denarii > -500, `${scenario}: ${city.population} people, ${city.denarii}`);
  }
});

test('their boats come up the river while the card is open, and are gone a few days later', () => {
  const city = big();
  const at = (day) => { city.gameDay = day; city.elapsedGameSeconds = (day - 1) * 2; return boatsAt(city); };
  assert.equal(at(480), null);
  city.stories.river.day = 511;
  assert.equal(at(480), null);
  const way = Array.from({ length: CARD_DAYS + 1 }, (_, index) => at(500 + index));
  assert.equal(way[0], 1);
  assert.equal(way.at(-1), 0);
  way.slice(1).forEach((now, index) => assert.ok(now < way[index]));
  Object.assign(city.stories.river, { day: null, last: { day: 511, held: true } });
  assert.equal(at(511), 0);
  assert.ok(at(513) > 0);
  assert.equal(at(517), null);
});
