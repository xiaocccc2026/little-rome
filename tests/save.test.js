'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore, getLocale, setLocale, t } = require('../src/save');

test('translation resolves supported locale variants and interpolates parameters', () => {
  assert.equal(setLocale('zh-Hant-TW'), 'zh-TW');
  assert.equal(getLocale(), 'zh-TW');
  assert.equal(t('save.saved', { slot: 2 }), '已儲存第 2 個存檔。');
  assert.equal(t('save.saved', { slot: 3 }, 'ja-JP'), 'スロット 3 に保存しました。');
  assert.equal(t('save.saved', { slot: 4 }, 'unsupported'), 'Saved slot 4.');
  assert.equal(t('missing.key', {}, 'unsupported'), 'This message is unavailable.');
  assert.equal(t('save.saved', { slot: 5 }, 'zh-CN'), 'Saved slot 5.');
  assert.throws(() => setLocale('fr'), /Unsupported locale/);
  assert.equal(setLocale('en'), 'en');
});

test('memory backend saves, lists, clones, updates, and deletes slots', async () => {
  const store = createSaveStore({
    now: (() => {
      let time = 10;
      return () => time++;
    })()
  });
  assert.equal(store.backend, 'memory');
  const state = { city: { population: 12 } };
  const first = await store.save(2, state, { playTimeSeconds: 30 });
  state.city.population = 99;
  assert.equal(first.state.city.population, 12);
  assert.equal(first.createdAt, 10);
  assert.equal((await store.load(2)).state.city.population, 12);

  await store.save(0, { autosave: true });
  const slots = await store.list();
  assert.deepEqual(slots.map((save) => save.slot), [0, 2]);
  assert.equal((await store.save(2, { revised: true })).createdAt, first.createdAt);
  assert.equal(await store.delete(2), true);
  assert.equal(await store.delete(2), false);
  assert.equal(await store.load(2), null);
});

test('portable saves validate input, protect occupied slots, and allow explicit overwrite', async () => {
  let time = 100;
  const source = createSaveStore({ now: () => time++, locale: 'ja' });
  const target = createSaveStore({ now: () => time++, locale: 'en' });
  await source.save(1, { year: 7 }, { playTimeSeconds: 60 });
  const file = await source.exportSave(1);
  const imported = await target.importSave(file, { slot: 3 });
  assert.equal(imported.slot, 3);
  assert.deepEqual(imported.state, { year: 7 });
  await assert.rejects(target.importSave(file, { slot: 3 }), /slot 3/i);
  const replaced = await target.importSave(file, { slot: 3, overwrite: true });
  assert.deepEqual(replaced.state, { year: 7 });
  await assert.rejects(target.importSave('not json'), /invalid|format/i);
  await assert.rejects(source.exportSave(99), /見つかりません/);
  await assert.rejects(
    target.importSave(JSON.stringify({
      format: 'little-rome-save',
      version: 1,
      save: { ...imported, saveSchemaVersion: 999 }
    })),
    /version/i
  );
});

class FakeRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
  }
}

class FakeObjectStore {
  constructor(transaction, records, name) {
    this.transaction = transaction;
    this.records = records;
    this.name = name;
    this.indexNames = { contains: () => false };
  }

  createIndex() {}

  request(operation) {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      try {
        request.result = operation();
        if (request.onsuccess) request.onsuccess({ target: request });
      } catch (error) {
        request.error = error;
        if (request.onerror) request.onerror({ target: request });
        this.transaction.error = error;
      }
      this.transaction.pending -= 1;
      this.transaction.completeWhenIdle();
    });
    return request;
  }

  get(key) {
    return this.request(() => this.records.get(key));
  }

  getAll() {
    return this.request(() => [...this.records.values()]);
  }

  put(value) {
    return this.request(() => {
      this.records.set(value.id, structuredClone(value));
      return value.id;
    });
  }

  delete(key) {
    return this.request(() => this.records.delete(key));
  }
}

class FakeTransaction {
  constructor(database, name) {
    this.database = database;
    this.name = name;
    this.pending = 0;
    this.error = null;
    this.oncomplete = null;
    this.onabort = null;
    this.completed = false;
  }

  objectStore(name) {
    return new FakeObjectStore(this, this.database.records.get(name), name);
  }

  abort() {
    queueMicrotask(() => {
      if (this.onabort) this.onabort({ target: this });
    });
  }

  completeWhenIdle() {
    if (this.pending !== 0 || this.completed) return;
    queueMicrotask(() => {
      if (this.pending !== 0 || this.completed) return;
      this.completed = true;
      if (this.oncomplete) this.oncomplete({ target: this });
    });
  }
}

class FakeDatabase {
  constructor() {
    this.records = new Map();
    this.objectStoreNames = { contains: (name) => this.records.has(name) };
  }

  createObjectStore(name) {
    const records = new Map();
    this.records.set(name, records);
    return new FakeObjectStore({ pending: 0 }, records, name);
  }

  transaction(name) {
    return new FakeTransaction(this, name);
  }

  close() {}
}

class FakeIndexedDB {
  constructor() {
    this.databases = new Map();
  }

  open(name) {
    const request = new FakeRequest();
    queueMicrotask(() => {
      let database = this.databases.get(name);
      const created = !database;
      if (!database) {
        database = new FakeDatabase();
        this.databases.set(name, database);
      }
      request.result = database;
      if (created && request.onupgradeneeded) {
        request.transaction = { objectStore: (storeName) => {
          const records = database.records.get(storeName);
          return new FakeObjectStore({ pending: 0 }, records, storeName);
        } };
        request.onupgradeneeded({ target: request });
      }
      if (request.onsuccess) request.onsuccess({ target: request });
    });
    return request;
  }
}

test('IndexedDB backend stores envelopes and survives a new store instance', async () => {
  const indexedDB = new FakeIndexedDB();
  const first = createSaveStore({ indexedDB, databaseName: 'save-test' });
  assert.equal(first.backend, 'indexeddb');
  await first.save(4, { seeded: true });
  await first.close();

  const reopened = createSaveStore({ indexedDB, databaseName: 'save-test' });
  assert.deepEqual((await reopened.load(4)).state, { seeded: true });
  assert.equal((await reopened.list()).length, 1);
  await reopened.close();
});
