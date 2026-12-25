import test from 'node:test';
import assert from 'node:assert/strict';
import { startChronicle, writeIssue } from '../src/chronicle.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { advanceEvents, arrivalRate } from '../src/events.js';
import { APART, HAPPENINGS, MOST_CHILDREN, childName, childrenOf, familyLines, isFamilies, partnerOf, storyParams } from '../src/families.js';
import { createGameState, populationOf, settleCityMonth } from '../src/game-state.js';
import { GUESTS, GUEST_ROUTES, HELP_DAYS, helpLeft } from '../src/guests.js';
import { translations } from '../src/i18n.js';
import { advanceProject } from '../src/orders.js';
import { personText } from '../src/people-talk.js';
import { startOf, wayOf } from '../src/stories-view.js';
import { STORY_WORDS } from '../src/story-words.js';
import { FIXED_ROUTE_TILES, STROLLERS, cartRoute, routeTiles } from '../src/street-life.js';
import { citizenOf, citizens, isChild, isWoman } from '../src/townspeople.js';
import { meetVisitor, rumourOf, visitorsHere } from '../src/visitors.js';
import { playCity } from './play-city.mjs';

const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
const inWords = (locale) => {
  const t = (key) => translations[locale][key];
  return { t, locale, fill: (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]) };
};
const news = [];
const { city: grown } = playCity({ years: 4, onDay: (city, day) => {
  const { report } = city.stories.families;
  if (report && report !== news.at(-1)?.report) news.push({ day, report });
} });

test('in four years people marry, have children, and the children go to school and find work', () => {
  const { couples, children, left } = grown.stories.families;
  assert.ok(couples.length >= 2, `${couples.length} couples`);
  assert.ok(children.length >= 2, `${children.length} children`);
  assert.ok(Object.keys(left).length >= 1 || children.some(({ work }) => work));
  for (const what of HAPPENINGS) assert.ok(news.some(({ report }) => report.key.startsWith(`family_${what}`)), what);
});

test('one thing at a time, a month or more apart', () => {
  news.slice(1).forEach(({ day }, index) => assert.ok(day - news[index].day >= APART[0], `days ${news[index].day} and ${day}`));
  assert.ok(news.length >= 16, `${news.length} in four years`);
});

test('a couple is a man and a woman from two homes, and lives in one', () => {
  const { couples } = grown.stories.families;
  assert.equal(new Set(couples.flatMap(({ a, b }) => [a, b])).size, couples.length * 2);
  for (const { a, b } of couples) {
    const [one, other] = [citizens()[a], citizens()[b]];
    assert.notEqual(isWoman(one.look), isWoman(other.look));
    assert.ok(!isChild(one.look) && !isChild(other.look));
    assert.ok(one.x !== other.x || one.y !== other.y);
    assert.equal(citizenOf(grown, a).home, citizenOf(grown, b).home);
    assert.equal(partnerOf(grown, a), b);
    assert.equal(partnerOf(grown, b), a);
    assert.equal(wayOf(grown, b), STROLLERS[a].route); // they walk together
    assert.notDeepEqual(startOf(grown, b), startOf(grown, a));
  }
});

test('children: names of their own, no more than fit, and counted', () => {
  const { children, couples } = grown.stories.families;
  const names = [...citizens().map(({ name }) => name.en), ...children.map((child) => childName(child, 'en'))];
  assert.equal(new Set(names).size, names.length);
  couples.forEach(({ a }) => assert.ok(childrenOf(grown, a).length <= MOST_CHILDREN));
  assert.equal(grown.population, populationOf(grown));
  assert.ok(grown.residences.every(({ residents, capacity }) => residents <= capacity));
});

test('saved in the middle, life goes on the same; an old save begins today', () => {
  const half = playCity({ years: 1 }).city;
  const again = reopened(half);
  assert.deepEqual(again.stories, half.stories);
  for (const city of [half, again]) { city.gameDay += 400; advanceEvents(city); }
  assert.deepEqual(again.stories, half.stories);
  const old = JSON.parse(JSON.stringify(serializeCity(half)));
  delete old.stories;
  const opened = restoreCity(old);
  assert.deepEqual(opened.stories.families.couples, []);
  opened.gameDay += 61;
  advanceEvents(opened);
  assert.equal(opened.stories.families.couples.length, 1);
});

test('a broken family does not load', () => {
  for (const [part, value] of [['couples', [{ a: 1, b: 1, day: 3 }]], ['couples', [{ a: 99, b: 1, day: 3 }]], ['jobs', { 3: 7 }], ['left', { x: 1 }], ['children', [{ sex: 'man', name: 0, couple: 4 }]]]) {
    assert.equal(isFamilies({ ...createGameState().stories.families, [part]: value }), false, part);
  }
});

test('whoever waits for an answer keeps their home', () => {
  const city = createGameState();
  for (let day = 1; day < 720; day += 1) {
    city.gameDay = day;
    city.petitions.loan = { person: 0, day: 9999, back: 50 };
    advanceEvents(city);
  }
  assert.equal(partnerOf(city, 0), null);
});

test('the paper tells it once, in every language, without gaps', () => {
  for (const { report } of news) {
    const { key, ...who } = report;
    for (const locale of ['zh-TW', 'en', 'ja']) {
      const { t, fill } = inWords(locale);
      for (const words of [key, ...[0, 1, 2].map((variant) => `news_${key}_${variant}`)]) {
        assert.doesNotMatch(fill(words, storyParams(who, { t, locale })), /undefined|null|\{/, `${locale} ${words}`);
      }
      for (let index = 0; index < 12; index += 1) {
        assert.doesNotMatch(personText(grown, { is: 'citizen', index }, inWords(locale)), /undefined|null|\{/);
      }
    }
  }
  const city = createGameState();
  city.gameDay = 31;
  startChronicle(city, 1);
  city.stories.families.report = { key: 'family_wedding', person: 0, other: 1 };
  assert.deepEqual(writeIssue(city).lines[0].key, 'family_wedding');
  assert.notEqual(writeIssue(city).lines[0].key, 'family_wedding');
  assert.ok(reopened(city).chronicle);
});

test('the words of the stories take nothing from the other words', () => {
  const [first, ...others] = Object.values(STORY_WORDS).map((words) => Object.keys(words).sort());
  others.forEach((keys) => assert.deepEqual(keys, first));
});

test('someone with a family says so', () => {
  const { a } = grown.stories.families.couples[0];
  assert.ok(personText(grown, { is: 'citizen', index: a }, inWords('zh-TW')).includes(familyLines(grown, a, inWords('zh-TW'))[0]));
});

// --- The architect and the engineer

const ready = () => {
  const city = createGameState();
  city.residences.slice(0, 9).forEach((home) => { home.level = 5; });
  city.buildings.push({ kind: 'bathhouse', x: 40, y: 3, public: true, workersRequired: 1, workersAssigned: 1, monthlyMaintenance: 5 });
  return city;
};
const daysHere = (city, id) => Array.from({ length: 1080 }, (_, index) => index + 1).filter((day) => { city.gameDay = day; return visitorsHere(city).includes(id); });

test('guests come from the second year on, when there is something to see, and the paper knows first', () => {
  for (const id of GUESTS) {
    assert.deepEqual(daysHere(createGameState(), id), []);
    const days = daysHere(ready(), id);
    assert.ok(days[0] > 360 && days.some((day) => day > 720), `${id} first on day ${days[0]}`);
    const city = ready();
    const told = Array.from({ length: 24 }, (_, month) => month * 30 + 1).filter((day) => { city.gameDay = day; return rumourOf(city) === id; });
    assert.equal(told.length, 1, id);
    assert.ok(days[0] - told[0] > 0 && days[0] - told[0] <= 30, `${id}: paper on ${told[0]}, here on ${days[0]}`);
  }
});

test('guests walk on roads that stay, a way nobody else takes', () => {
  const loop = (id) => routeTiles(cartRoute({ out: GUEST_ROUTES[id] })).map(String);
  const turned = (tiles, by) => [...tiles.slice(by), ...tiles.slice(0, by)].join(' ');
  for (const id of GUESTS) {
    const own = loop(id);
    assert.ok(own.every((tile) => FIXED_ROUTE_TILES.has(tile)), id);
    const others = [...STROLLERS.map(({ route }) => routeTiles(route).map(String)), ...GUESTS.filter((other) => other !== id).map(loop)];
    for (const other of others) for (const way of [other, [...other].reverse()]) {
      assert.ok(!way.some((_, by) => turned(way, by) === own.join(' ')), id);
    }
  }
});

test('met once, they help for one season and no longer', () => {
  const effects = {
    poet: (city) => arrivalRate(city),
    architect: (city) => {
      const project = { kind: 'housing', tiles: [[1, 1]], progress: 0 };
      advanceProject(project, 1, 1, city);
      return project.progress;
    },
    engineer: (city) => -settleCityMonth(structuredClone(city)).maintenance
  };
  for (const id of ['poet', ...GUESTS]) {
    const city = ready();
    if (id === 'poet') city.visitors.met.poet = city.gameDay = 400;
    const [day] = id === 'poet' ? [400] : daysHere(city, id);
    city.gameDay = day;
    if (id !== 'poet') {
      const before = effects[id](city);
      assert.equal(meetVisitor(city, id), true);
      assert.equal(meetVisitor(city, id), false);
      assert.ok(effects[id](city) > before, id);
    }
    assert.equal(helpLeft(city, id), HELP_DAYS);
    const helped = effects[id](city);
    const again = reopened(city.buildings.at(-1).x === 40 ? { ...city, buildings: city.buildings.slice(0, -1) } : city);
    assert.equal(helpLeft(again, id), HELP_DAYS);
    city.gameDay += HELP_DAYS;
    assert.equal(helpLeft(city, id), 0);
    assert.ok(effects[id](city) < helped, id);
  }
});
