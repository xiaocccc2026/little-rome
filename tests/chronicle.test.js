import test from 'node:test';
import assert from 'node:assert/strict';
import { PHOTOS_KEPT, createAlbum, photoArea, photoToDrop } from '../src/album.js';
import { createNewsSheet } from '../src/chronicle-view.js';
import { ISSUES_KEPT, isChronicle, startChronicle, writeIssue } from '../src/chronicle.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { createSaveStore } from '../src/save.js';
import { createSettings } from '../src/settings.js';
import { citizens } from '../src/townspeople.js';
import { storyParams } from '../src/families.js';
import { playCity } from './play-city.mjs';

const freshCity = () => {
  const city = createGameState();
  startChronicle(city, 1);
  return city;
};
const keys = ({ lines }) => lines.map(({ key }) => key);
const said = ({ lines }, locale = 'en') => lines.map(({ key, variant, params }) => (
  translations[locale][`news_${key}_${variant}`].replace(/\{(\w+)\}/g, (_, name) => ({ what: params.kinds, ...storyParams(params, { t: (word) => translations[locale][word], locale }) }[name] ?? params[name]))));

test('the three lines are what changed in the month', () => {
  const city = freshCity();
  city.gameDay = 31;
  city.population += 12;
  city.residences.push({ ...city.residences[0], x: 90, y: 90, level: 0 });
  const first = writeIssue(city);
  assert.equal(first.month, 0);
  assert.deepEqual(first.lines[0].params, { count: 12 });
  assert.deepEqual([first.lines[0].key, first.lines[1].key, first.lines[1].params.count], ['came', 'homes', 1]);

  city.gameDay = 61;
  city.population -= 5;
  city.buildings.push({ kind: 'school', x: 91, y: 90, complete: true });
  city.residences[0].fire = { day: 60 };
  const second = writeIssue(city);
  assert.deepEqual(keys(second), ['left', 'built', 'fire']);
  assert.deepEqual(second.lines.map(({ params }) => params), [{ count: 5 }, { kinds: ['school'] }, { count: 1 }]);
});

test('months without news never say the same thing twice running', () => {
  const city = freshCity();
  let before = [];
  for (let month = 1; month <= 14; month += 1) {
    city.gameDay = month * 30 + 1;
    const issue = writeIssue(city);
    assert.deepEqual(keys(issue).slice(0, 2), ['nobodyCame', 'nothingBuilt']);
    const now = said(issue);
    now.forEach((line, index) => assert.notEqual(line, before[index]));
    before = now;
  }
  assert.equal(city.chronicle.issues.length, ISSUES_KEPT);
  assert.equal(city.chronicle.issues.at(-1).month, 13);
});

test('two years of play: true every month, saved, readable in three languages', () => {
  const city = freshCity();
  let population = city.population;
  let last = [];
  let months = 0;
  playCity({ years: 2, city, onDay: () => {
    if ((city.gameDay - 1) % 30 || city.gameDay === 1) return;
    const issue = writeIssue(city);
    months += 1;
    const [people] = issue.lines;
    const change = { came: people.params.count, left: -people.params.count, nobodyCame: 0 }[people.key];
    // Some months the first line is about a family (#114).
    if (!people.key.startsWith('family_')) assert.equal(change, city.population - population);
    population = city.population;
    for (const locale of ['zh-TW', 'en', 'ja']) {
      for (const line of said(issue, locale)) assert.doesNotMatch(line, /undefined|NaN|\{/);
    }
    const now = said(issue);
    now.forEach((line, index) => assert.notEqual(line, last[index]));
    last = now;
  } });
  assert.ok(months >= 23);
  const again = restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
  assert.deepEqual(again.chronicle, city.chronicle);
});

test('a save from before the paper opens without one; a broken one is refused', () => {
  const old = serializeCity(createGameState());
  delete old.chronicle;
  assert.equal(restoreCity(old).chronicle, null);
  const broken = serializeCity(freshCity());
  broken.chronicle.issues = [{ month: 0, lines: [] }];
  assert.throws(() => restoreCity(broken), /chronicle/);
  assert.equal(isChronicle(null), true);
});

test('the 41st picture drops one from the middle, never the first', async () => {
  const album = createAlbum(createSaveStore({ appVersion: '1' }).photos);
  for (let season = 1; season <= 60; season += 1) {
    await album.add({ city: 1, day: season * 90, population: season, image: 'x', at: season });
    const photos = await album.list();
    assert.ok(photos.length <= PHOTOS_KEPT);
    assert.equal(photos[0].day, 90);
    assert.deepEqual(photos.slice(-8).map(({ day }) => day),
      Array.from({ length: Math.min(8, season) }, (_, index) => (season - Math.min(8, season) + 1 + index) * 90));
  }
  const days = (await album.list()).map(({ day }) => day);
  const widest = Math.max(...days.slice(1).map((day, index) => day - days[index]));
  assert.ok(widest <= 270, `a gap of ${widest} days`);
  assert.equal(album.kept, false);
  await album.clear();
  assert.deepEqual(await album.list(), []);
});

test('emptying an album takes the pictures another page added too (#108)', async () => {
  const { photos } = createSaveStore({ appVersion: '1' });
  const [one, two] = [createAlbum(photos), createAlbum(photos)];
  await one.add({ city: 1, day: 90, population: 1, image: 'a', at: 1 });
  await two.add({ city: 1, day: 180, population: 1, image: 'b', at: 2 });
  await two.add({ city: 2, day: 90, population: 1, image: 'c', at: 3, place: 1 });
  await two.setCover(0, 'd');
  await one.clear(0);
  assert.deepEqual((await photos.all()).map(({ image }) => image), ['c']);
  assert.equal(await createAlbum(photos).cover(0), null);
});

// Just enough of a page for the sheet of the paper.
function fakeElement() {
  const classes = new Set();
  const heard = {};
  return {
    hidden: false, append() {}, replaceChildren() {}, setAttribute() {},
    classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) },
    addEventListener: (name, listener) => { heard[name] = listener; },
    click: () => heard.click()
  };
}

test('the red dot is for each city, survives a reload and stays off while reading (#108)', (t) => {
  globalThis.document = { createElement: fakeElement };
  t.after(() => { delete globalThis.document; });
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const cityWith = (id) => {
    const city = createGameState();
    startChronicle(city, id);
    city.gameDay = 31;
    writeIssue(city);
    return city;
  };
  // Opening the page again: only the browser's storage is the same.
  const open = (city) => {
    const settings = createSettings({ storage: () => storage });
    const [sheet, button] = [Object.assign(fakeElement(), { hidden: true }), fakeElement()];
    const news = createNewsSheet({
      sheet, button, city, t: (key) => key, fill: (key) => key, dateText: String, wordsFor: () => ({}), onOpen() {},
      read: () => settings.get('newsRead'), onRead: (newsRead) => settings.set({ newsRead })
    });
    news.render();
    return { ...news, button, dot: () => button.classList.contains('unread') };
  };
  const [rome, ostia] = [cityWith(1), cityWith(2)];
  const page = open(rome);
  assert.equal(page.dot(), true);
  page.button.click();
  assert.equal(page.dot(), false);
  assert.equal(open(rome).dot(), false, 'after a reload');
  assert.equal(open(ostia).dot(), true, 'the same month in another city');
  rome.gameDay = 61;
  writeIssue(rome);
  page.render();
  assert.equal(page.dot(), false, 'it came out while the paper was open');
  page.close();
  rome.gameDay = 91;
  writeIssue(rome);
  page.render();
  assert.equal(page.dot(), true);
});

test('the same day again replaces the picture; many short cities still fit', async () => {
  const album = createAlbum(createSaveStore({ appVersion: '1' }).photos);
  await album.add({ city: 1, day: 90, population: 1, image: 'a', at: 1 });
  await album.add({ city: 1, day: 90, population: 2, image: 'b', at: 2 });
  assert.deepEqual((await album.list()).map(({ image }) => image), ['b']);
  const many = Array.from({ length: PHOTOS_KEPT + 1 }, (_, index) => ({ id: String(index), city: index, day: 90, at: index }));
  assert.ok(photoToDrop(many));
  assert.notEqual(photoToDrop(many), many[0]);
  assert.equal(photoToDrop(many.slice(1)), null);
});

test('a picture never reaches outside the drawn world', () => {
  assert.deepEqual(photoArea([{ x: 10, y: 20 }, { x: 900, y: 700 }], { width: 950, height: 720 }),
    { left: 0, top: 0, width: 950, height: 720 });
});
