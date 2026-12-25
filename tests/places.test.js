import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlbum } from '../src/album.js';
import { decodeCity, encodeCity } from '../src/city-code.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { createGameState } from '../src/game-state.js';
import { MAX_IMPORT, PLACES, createPlaces, lastPlayed, placeOf, slotsOf } from '../src/places.js';
import { createSaveStore } from '../src/save.js';
import { FakeDatabase, FakeIndexedDB } from './fake-indexeddb.mjs';

const VERSION = '0.2.74';
const cityOf = (people) => {
  const city = createGameState();
  city.residences[0].residents = people;
  return serializeCity(city);
};
function kit(options = {}) {
  const store = createSaveStore({ appVersion: VERSION, databaseName: 'places', ...options });
  const open = { place: 0 };
  const album = createAlbum(store.photos, () => open.place);
  return { store, album, open, places: createPlaces({ store, album, restore: restoreCity, appVersion: VERSION, locks: options.locks ?? null, channel: options.channel ?? null }) };
}

test('the saves from before are the first city; the others get numbers of their own', () => {
  assert.deepEqual(slotsOf(0), { manual: 0, auto: 1 });
  const all = PLACES.flatMap((place) => Object.values(slotsOf(place)));
  assert.equal(new Set(all).size, 6);
  for (const place of PLACES) for (const slot of Object.values(slotsOf(place))) assert.equal(placeOf(slot), place);
  assert.equal(lastPlayed([]), null);
  assert.equal(lastPlayed([{ slot: 1, updatedAt: 5 }, { slot: 2, updatedAt: 9 }, { slot: 40, updatedAt: 99 }]).slot, 2);
});

for (const [version, photos] of [['0.2.59', false], ['0.2.68', true]]) {
  test(`a database of v${version} opens with both saves${photos ? ' and the pictures' : ''} in the first place`, async () => {
    const indexedDB = new FakeIndexedDB();
    const old = new FakeDatabase();
    old.createObjectStore('saves');
    if (photos) {
      old.createObjectStore('photos');
      old.records.get('photos').set('7-90', { id: '7-90', city: 7, day: 90, population: 200, image: 'spring', at: 1 });
    }
    indexedDB.databases.set('places', old);
    indexedDB.versions.set('places', photos ? 2 : 1);
    for (const [slot, people] of [[0, 20], [1, 21]]) {
      old.records.get('saves').set(`slot-${slot}`, {
        id: `slot-${slot}`, slot, appVersion: version, saveSchemaVersion: 3, locale: 'zh-TW', createdAt: 1, updatedAt: 2 + slot,
        playTimeSeconds: 0, state: cityOf(people), summary: { population: people, budget: 1 }
      });
    }
    const { store, album, places, open } = kit({ indexedDB });
    assert.deepEqual((await store.load(0)).state, cityOf(20));
    assert.deepEqual((await store.load(1)).state, cityOf(21));
    const [first, second, third] = await places.list();
    assert.equal(first.slot, 1, 'the newer of the two');
    assert.deepEqual([second, third], [null, null]);
    assert.deepEqual((await album.list()).map(({ image }) => image), photos ? ['spring'] : []);
    open.place = 1;
    assert.deepEqual(await album.list(), []);
  });
}

test('saving and deleting the second city leaves the first alone, pictures too', async () => {
  const { store, album, places, open } = kit();
  await store.save(slotsOf(0).manual, cityOf(20));
  await album.add({ city: 7, day: 90, population: 1, image: 'first' });
  open.place = 1;
  await store.save(slotsOf(1).auto, cityOf(5));
  await album.add({ city: 7, day: 90, population: 1, image: 'second' });
  await album.setCover(1, 'small');
  assert.equal(await album.cover(1), 'small');
  assert.deepEqual((await album.list()).map(({ image }) => image), ['second'], 'a cover is no picture of the album');
  await places.remove(1);
  assert.deepEqual((await places.list()).map(Boolean), [true, false, false]);
  assert.deepEqual((await store.load(0)).state, cityOf(20));
  assert.deepEqual(await album.list(), []);
  assert.equal(await album.cover(1), null);
  open.place = 0;
  assert.deepEqual((await album.list()).map(({ image }) => image), ['first']);
  assert.equal(await album.cover(0), 'first', 'without a cover the newest picture will do');
});

test('out to a file and into another place: the same city', async () => {
  const { store, places } = kit();
  await store.save(slotsOf(0).auto, cityOf(17));
  await store.save(slotsOf(2).auto, cityOf(3));
  const { name, text } = await places.exportFile(0);
  assert.equal(name, 'little-rome-1-year-1.json');
  await places.importFile(text, 2);
  const [first, , third] = await places.list();
  assert.deepEqual(third.state, first.state);
  assert.deepEqual(restoreCity(third.state), restoreCity(cityOf(17)));
  assert.equal(await store.load(slotsOf(2).auto), null, 'nothing of the city that was there');
});

test('a bad file says why and changes nothing', async () => {
  const { store, album, places } = kit();
  await store.save(slotsOf(0).auto, cityOf(17));
  await album.add({ city: 7, day: 90, population: 1, image: 'kept' });
  const good = JSON.parse((await places.exportFile(0)).text);
  const changed = (change) => {
    const file = structuredClone(good);
    change(file);
    return JSON.stringify(file);
  };
  for (const [text, why] of [
    ['{"half', 'importBad'], ['null', 'importBad'], ['{"format":"another-game","save":{}}', 'importBad'],
    [' '.repeat(MAX_IMPORT + 1), 'importTooBig'],
    [changed((file) => { file.save.saveSchemaVersion = 99; }), 'importTooNew'],
    [changed((file) => { file.version = 2; }), 'importTooNew'],
    [changed((file) => { file.save.appVersion = '0.3.0'; file.save.state.buildings.push({ kind: 'colosseum', x: 1, y: 1 }); }), 'importTooNew'],
    [changed((file) => { file.save.state.buildings.push({ kind: 'colosseum', x: 1, y: 1 }); }), 'importBroken'],
    [changed((file) => { delete file.save.state; }), 'importBroken'],
    [changed((file) => { file.save = null; }), 'importBroken']
  ]) {
    await assert.rejects(places.importFile(text, 0), { message: why });
    assert.deepEqual((await places.list())[0].state, cityOf(17));
    assert.equal((await album.list()).length, 1);
  }
});

// Just enough of the browser's locks and its channel between pages.
function browser() {
  const held = new Map(); // name -> { client, lose }
  const wait = () => new Promise((resolve) => { setTimeout(resolve, 2); });
  const pages = new Set();
  return (client) => {
    const listeners = [];
    const page = { client, listeners };
    pages.add(page);
    return {
      locks: {
        async request(name, { signal, steal }, work) {
          if (steal) held.get(name)?.lose(new Error('stolen'));
          while (!steal && held.has(name)) {
            if (signal?.aborted) throw new Error('AbortError');
            await wait();
          }
          let lose;
          const lost = new Promise((_, reject) => { lose = reject; });
          const lock = { client, lose };
          held.set(name, lock);
          try { return await Promise.race([work(), lost]); } finally { if (held.get(name) === lock) held.delete(name); }
        },
        query: async () => ({ held: [...held].map(([name, { client: clientId }]) => ({ name, clientId })) })
      },
      channel: {
        addEventListener: (_, listener) => listeners.push(listener),
        postMessage: (data) => pages.forEach((other) => {
          if (other !== page) other.listeners.forEach((listener) => queueMicrotask(() => listener({ data })));
        })
      }
    };
  };
}

test('one page plays a city; the next one is told, until the first is closed', async () => {
  const open = browser();
  const [one, two] = ['one', 'two'].map((name) => kit(open(name)).places);
  assert.equal(await one.claim(0), true);
  assert.equal(await one.isMine(0), true);
  assert.equal(await two.claim(0, 20), false);
  assert.equal(await two.isElsewhere(0), true);
  assert.equal(await one.isElsewhere(0), false);
  assert.equal(await two.claim(1, 20), true);
  assert.equal(await one.claim(2, 20), true, 'moving on frees the city left behind');
  assert.equal(await two.claim(0, 100), true);
});

test('taking a city over: the other page saves first, stops, and never writes again; and back', async () => {
  const open = browser();
  const { store } = kit();
  // A page as main.js has it: it plays, saves when it may, and stands still.
  const pageOf = (name, sleeps = false) => {
    const page = { people: 1, stopped: false };
    page.save = async () => {
      const { people } = page;
      if (await page.places.isMine(0)) await store.save(slotsOf(0).auto, cityOf(people));
    };
    const { channel, locks } = open(name);
    page.places = createPlaces({
      store, album: createAlbum(store.photos), restore: restoreCity, appVersion: VERSION, locks,
      channel: sleeps ? { addEventListener() {}, postMessage() {} } : channel,
      onAsked: () => { page.stopped = true; return page.save(); },
      onLost: () => { page.stopped = true; }
    });
    return page;
  };
  const saved = async () => (await store.load(1)).state;
  const [first, second] = [pageOf('one'), pageOf('two')];
  assert.equal(await first.places.claim(0), true);
  first.people = 12;
  await second.places.takeOver(0);
  assert.equal(first.stopped, true);
  assert.deepEqual(await saved(), cityOf(12), 'the last of the first page');
  first.people = 13;
  await first.save();
  assert.deepEqual(await saved(), cityOf(12), 'the first page writes no more');
  second.people = 14;
  await second.save();
  assert.deepEqual(await saved(), cityOf(14));
  // And back again.
  first.stopped = false;
  second.people = 15;
  await first.places.takeOver(0);
  assert.equal(second.stopped, true);
  assert.deepEqual(await saved(), cityOf(15));

  // A page asleep on a phone does not answer: it loses the city anyway.
  await first.places.claim(1);
  const asleep = pageOf('three', true);
  await asleep.places.claim(0);
  asleep.people = 20;
  await second.places.takeOver(0, 20);
  assert.equal(await second.places.isMine(0), true);
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  assert.equal(asleep.stopped, true);
  await asleep.save();
  assert.deepEqual(await saved(), cityOf(15));
});

test('a page that got no place finds a free one before it saves, and never takes a city (#103)', async () => {
  const { store, places } = kit({ indexedDB: new FakeIndexedDB() });
  assert.equal(await places.findPlace(0), 0);
  await store.save(slotsOf(0).manual, cityOf(20));
  assert.equal(await places.findPlace(0), 1);
  await store.save(slotsOf(1).auto, cityOf(20));
  assert.equal(await places.findPlace(1), 2);
  await store.save(slotsOf(2).auto, cityOf(20));
  await assert.rejects(places.findPlace(0));
  assert.equal((await store.list()).length, 3);
});

test('the city on the screen goes to a file without any storage, and comes back (#103)', async () => {
  const dead = { list: () => Promise.reject(new Error('gone')), exportSave: () => Promise.reject(new Error('gone')) };
  const places = createPlaces({ store: dead, album: null, restore: restoreCity, appVersion: VERSION, locks: null, channel: null });
  const { name, text } = await places.exportFile(1, cityOf(17));
  assert.equal(name, 'little-rome-2-year-1.json');
  const there = kit({ indexedDB: new FakeIndexedDB() });
  assert.deepEqual((await there.places.importFile(text, 2)).state, cityOf(17));
});

test('a file without the roads people walk is refused and changes nothing (#103)', async () => {
  const { store, places } = kit({ indexedDB: new FakeIndexedDB() });
  await store.save(slotsOf(0).manual, cityOf(20));
  const file = JSON.parse((await places.exportFile(0)).text);
  file.save.state.roads = [];
  await assert.rejects(places.importFile(JSON.stringify(file), 0), /importBroken/);
  assert.deepEqual((await store.load(slotsOf(0).manual)).state, cityOf(20));
});

test('a friend\'s city code opens in an empty place and never replaces a city (#165)', async () => {
  const { places, store, album } = kit({ indexedDB: new FakeIndexedDB() });
  await store.save(slotsOf(0).manual, cityOf(17));
  await store.save(slotsOf(1).auto, cityOf(18)); // only the game's own save
  const friend = serializeCity(await decodeCity(await encodeCity(cityOf(25))));
  for (const place of [0, 1]) await assert.rejects(places.addCity(friend, place), { message: 'codeNoRoom' });
  await assert.rejects(places.addCity({ ...friend, denarii: 'many' }, 2));
  assert.equal((await places.list())[2], null);
  await places.addCity(friend, 2);
  const [first, second, third] = await places.list();
  assert.deepEqual([first.state, second.state, third.state], [cityOf(17), cityOf(18), friend]);
  assert.deepEqual(await album.list(), []);
  await assert.rejects(places.addCity(friend, 2), { message: 'codeNoRoom' });
});
