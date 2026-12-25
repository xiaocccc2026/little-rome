import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, PEOPLE, SEEN, WAYS, WHATS, WRITERS, diaryOf, isDiary, startingDiary, writeDiary } from '../src/diary.js';
import { DIARY_WORDS } from '../src/diary-words.js';
import { advanceEvents, festivalOn } from '../src/events.js';
import { createGameState } from '../src/game-state.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { translations } from '../src/i18n.js';
import { citizens, isChild } from '../src/townspeople.js';

const inWords = (locale) => {
  const words = { ...translations[locale], ...DIARY_WORDS[locale] };
  const t = (key) => words[key];
  return { t, locale, fill: (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]) };
};
const start = (seed = 5) => {
  const city = createGameState();
  city.residences.forEach((home) => { home.residents = home.capacity - 4; });
  city.population = city.residences.reduce((sum, { residents }) => sum + residents, 0);
  city.foodStock = 2000;
  city.events.seed = seed;
  city.diary = startingDiary();
  return city;
};
const live = (city, from, to, told = []) => {
  for (let day = from; day <= to; day += 1) {
    city.gameDay = day;
    city.elapsedGameSeconds = (day - 1) * 2;
    const news = advanceEvents(city);
    told.push(...news.map((item) => ({ ...item, day })));
    writeDiary(city, news);
  }
  return told;
};
const FOUR = 360 * 4;

test('a book for each of them, and an old city starts with empty ones', () => {
  assert.equal(PEOPLE, citizens().length);
  const old = serializeCity(start());
  delete old.diary;
  assert.ok(isDiary(restoreCity(old).diary));
  assert.throws(() => restoreCity({ ...serializeCity(start()), diary: { pages: [] } }), /diary/);
});

test('four years: everyone has something to tell, never more than fits, one line a day', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const city = start(seed);
    live(city, 2, FOUR);
    city.diary.pages.forEach((page, who) => {
      assert.ok(page.length >= 2 && page.length <= PAGES, `seed ${seed}, person ${who}: ${page.length}`);
      page.slice(1).forEach(({ day }, index) => assert.ok(day > page[index].day));
    });
    assert.ok(isDiary(city.diary));
  }
});

test('only what really happened, to the ones it happened to', () => {
  const city = start(9);
  const told = live(city, 2, FOUR);
  city.diary.pages.forEach((page, index) => {
    for (const { day, what, other } of page.filter((line) => line.what.startsWith('family_'))) {
      const news = told.find((item) => item.day === day && item.what === what);
      assert.ok(news, `${what} on day ${day}`);
      assert.ok([news.person, news.other].includes(index));
      if (other !== undefined) assert.deepEqual([index, other].sort(), [news.person, news.other].sort());
    }
  });
});

test('what everybody saw is written down by three, once', () => {
  const city = start();
  live(city, 2, 40);
  city.events.festival = { id: 'floralia', size: 'big', from: 41, until: 47 };
  for (let day = 41; day <= 46; day += 1) {
    city.gameDay = city.events.day = day;
    assert.ok(festivalOn(city));
    writeDiary(city);
  }
  const lines = () => city.diary.pages.flat().filter(({ day }) => day >= 41).map(({ what }) => what);
  assert.deepEqual(lines(), Array(WRITERS).fill('festival'));
  city.built.arch = 1;
  city.gameDay = city.events.day = 48;
  writeDiary(city, [{ type: 'story', what: 'raid_tookMoney', money: 3 }]);
  writeDiary(city);
  assert.equal(lines().filter((what) => what === 'took').length, WRITERS);
  assert.ok(lines().filter((what) => what === 'arch').length <= WRITERS); // who wrote of the bandits today has no room
});

test('a full book lets go of what everybody saw and keeps its own', () => {
  const city = start();
  city.diary.pages[0] = [
    { day: 1, what: 'family_wedding', way: 0, other: 1 }, ...Array.from({ length: PAGES - 1 }, (_, index) => ({ day: index + 2, what: 'festival', way: index % WAYS }))
  ];
  city.gameDay = city.events.day = 50;
  writeDiary(city, [{ type: 'story', what: 'family_job', person: 0, at: 'market' }]);
  const [first, ...rest] = city.diary.pages[0];
  assert.equal(first.what, 'family_wedding');
  assert.equal(rest.at(-1).what, 'family_job');
  assert.equal(rest.length, PAGES - 1);
});

test('never the same sentence twice running', () => {
  const city = start();
  for (const day of [10, 20, 30, 40]) {
    city.gameDay = city.events.day = day;
    writeDiary(city, [{ type: 'story', what: 'family_job', person: 3, at: 'market' }]);
  }
  city.diary.pages[3].slice(1).forEach(({ way }, index) => assert.notEqual(way, city.diary.pages[3][index].way));
});

test('kept and opened again it goes on the same; a broken one is refused', () => {
  const city = start(4);
  live(city, 2, 500);
  const again = structuredClone(city);
  again.diary = JSON.parse(JSON.stringify(city.diary));
  for (const one of [city, again]) live(one, 501, 900);
  assert.deepEqual(again.diary, city.diary);
  for (const broken of [null, { ...startingDiary(), pages: [] }, { ...startingDiary(), pages: citizens().map(() => [{ day: 1, what: 'flood', way: 0 }]) }]) assert.equal(isDiary(broken), false);
});

test('words for everything, for children and the old too, in three languages, without gaps', () => {
  const keys = ['diary', 'diaryOf', 'diaryEmpty', ...[...WHATS.map((what) => `diary_${what}`), ...SEEN.flatMap((what) => [`diary_${what}_kid`, `diary_${what}_elder`])].flatMap((key) => Array.from({ length: WAYS }, (_, way) => `${key}_${way}`))].sort();
  for (const words of Object.values(DIARY_WORDS)) assert.deepEqual(Object.keys(words).sort(), keys);
  const city = start(7);
  live(city, 2, FOUR);
  for (const locale of Object.keys(DIARY_WORDS)) {
    for (const { index } of citizens()) {
      const lines = diaryOf(city, index, inWords(locale));
      assert.equal(lines.length, city.diary.pages[index].length);
      for (const { text } of lines) assert.doesNotMatch(text, /undefined|null|\{/, text);
    }
  }
  const child = citizens().findIndex(({ look }) => isChild(look));
  city.diary.pages[child] = [{ day: 3, what: 'arch', way: 0 }];
  assert.equal(diaryOf(city, child, inWords('en'))[0].text, DIARY_WORDS.en.diary_arch_kid_0);
  const elder = citizens().findIndex(({ look }) => look.startsWith('elder'));
  city.diary.pages[elder] = [{ day: 3, what: 'arch', way: 0 }];
  assert.equal(diaryOf(city, elder, inWords('en'))[0].text, DIARY_WORDS.en.diary_arch_elder_0);
});
