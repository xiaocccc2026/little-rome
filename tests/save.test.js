import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaveStore, getLocale, setLocale, t } from '../src/save.js';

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

  clear() {
    return this.request(() => this.records.clear());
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
    this.versions = new Map();
  }

  open(name, version) {
    const request = new FakeRequest();
    queueMicrotask(() => {
      let database = this.databases.get(name);
      const created = (this.versions.get(name) ?? 0) < version;
      this.versions.set(name, version);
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

function makeImportPayload(saveOverrides = {}, state = { city: { population: 123 }, budget: 456 }) {
  return JSON.stringify({
    format: 'little-rome-save',
    version: 1,
    save: {
      id: 'slot-1',
      slot: 1,
      appVersion: '0.1.0',
      saveSchemaVersion: 1,
      locale: 'en',
      createdAt: 100,
      updatedAt: 110,
      playTimeSeconds: 0,
      state,
      ...saveOverrides
    }
  });
}

test('v1 import migrates to saveSchemaVersion 3 and preserves state and summary in load/list', async () => {
  const store = createSaveStore({ locale: 'en', now: () => 200 });
  const imported = await store.importSave(makeImportPayload());
  assert.equal(imported.saveSchemaVersion, 3);
  assert.equal(imported.migratedFrom, 1);
  assert.deepEqual(imported.summary, { population: 123, budget: 456 });
  assert.deepEqual(imported.state, { city: { population: 123 }, budget: 456 });

  const loaded = await store.load(1);
  assert.equal(loaded.saveSchemaVersion, 3);
  assert.equal(loaded.migratedFrom, 1);
  assert.deepEqual(loaded.summary, { population: 123, budget: 456 });
  assert.deepEqual(loaded.state, { city: { population: 123 }, budget: 456 });

  const listed = await store.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].slot, 1);
  assert.equal(listed[0].saveSchemaVersion, 3);
  assert.equal(listed[0].migratedFrom, 1);
  assert.deepEqual(listed[0].summary, { population: 123, budget: 456 });
  assert.deepEqual(listed[0].state, { city: { population: 123 }, budget: 456 });
});

test('importSave rejects saveSchemaVersion 4 as unsupported', async () => {
  const store = createSaveStore({ locale: 'en' });
  await assert.rejects(
    store.importSave(makeImportPayload({ saveSchemaVersion: 4 })),
    /unsupported|version|not supported/i
  );
});

test('importSave rejects saveSchemaVersion 0 as unsupported', async () => {
  const store = createSaveStore({ locale: 'en' });
  await assert.rejects(
    store.importSave(makeImportPayload({ saveSchemaVersion: 0 })),
    /unsupported|version|not supported/i
  );
});

function createAsyncErrorIndexedDB() {
  return {
    open() {
      const request = new FakeRequest();
      queueMicrotask(() => {
        request.error = new Error('boom async');
        if (request.onerror) request.onerror({ target: request });
      });
      return request;
    }
  };
}

async function assertMemoryFallback(indexedDB) {
  const store = createSaveStore({ indexedDB, databaseName: 'fallback-test', locale: 'en' });
  const saved = await store.save(1, { city: { population: 5 } }, { playTimeSeconds: 1 });
  assert.deepEqual(saved.state, { city: { population: 5 } });
  assert.equal(store.backend, 'memory');
  assert.equal(store.storageFallback, true);
  assert.equal(typeof store.fallbackReason, 'string');
  assert.ok(store.fallbackReason.length > 0);

  assert.deepEqual((await store.load(1)).state, { city: { population: 5 } });

  const listed = await store.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].slot, 1);
  assert.deepEqual(listed[0].state, { city: { population: 5 } });

  assert.equal(await store.delete(1), true);
  assert.equal(await store.load(1), null);
  assert.deepEqual(await store.list(), []);

  await assert.doesNotReject(() => store.close());
  return store;
}

test('memory fallback when indexedDB.open throws synchronously', async () => {
  const store = await assertMemoryFallback({
    open() {
      throw new Error('boom');
    }
  });
  assert.match(store.fallbackReason, /boom/);
});

test('memory fallback when indexedDB.open reports onerror asynchronously', async () => {
  const store = await assertMemoryFallback(createAsyncErrorIndexedDB());
  assert.match(store.fallbackReason, /boom/);
});

test('summary is extracted from state and metadata overrides it', async () => {
  const store = createSaveStore({ locale: 'en' });
  const state = { city: { population: 10, treasury: 20 } };

  const fromState = await store.save(0, state);
  assert.deepEqual(fromState.summary, { population: 10, budget: 20 });
  assert.deepEqual((await store.load(0)).summary, { population: 10, budget: 20 });

  const fromMetadataSummary = await store.save(1, state, {
    summary: { population: 111, budget: 222 }
  });
  assert.deepEqual(fromMetadataSummary.summary, { population: 111, budget: 222 });

  const fromMetadataFields = await store.save(2, state, { population: 33, budget: 44 });
  assert.deepEqual(fromMetadataFields.summary, { population: 33, budget: 44 });

  const partialSummary = await store.save(3, state, { summary: { population: 99 } });
  assert.deepEqual(partialSummary.summary, { population: 99, budget: 20 });

  const listed = await store.list();
  assert.deepEqual(listed.find((save) => save.slot === 0).summary, { population: 10, budget: 20 });
  assert.deepEqual(listed.find((save) => save.slot === 1).summary, { population: 111, budget: 222 });
  assert.deepEqual(listed.find((save) => save.slot === 2).summary, { population: 33, budget: 44 });
  assert.deepEqual(listed.find((save) => save.slot === 3).summary, { population: 99, budget: 20 });
});

test('summary uses null for missing or non-numeric values without blocking save', async () => {
  const store = createSaveStore({ locale: 'en' });

  const missing = await store.save(0, { city: {} });
  assert.deepEqual(missing.summary, { population: null, budget: null });
  assert.deepEqual(missing.state, { city: {} });

  const nonNumeric = await store.save(1, { city: { population: 'x', treasury: 'y' } });
  assert.deepEqual(nonNumeric.summary, { population: null, budget: null });
  assert.deepEqual((await store.load(1)).state, { city: { population: 'x', treasury: 'y' } });

  const nonNumericMetadata = await store.save(2, { city: { population: 10, treasury: 20 } }, {
    population: 'x',
    budget: 'y'
  });
  assert.deepEqual(nonNumericMetadata.summary, { population: null, budget: null });

  const listed = await store.list();
  assert.deepEqual(
    listed.map((save) => save.summary),
    [
      { population: null, budget: null },
      { population: null, budget: null },
      { population: null, budget: null }
    ]
  );
});

test('new save messages exist in zh-TW, en, and ja and interpolate parameters', () => {
  const paramsByKey = {
    'save.loaded': { slot: 7 },
    'save.migrated': { slot: 7, from: 1, to: 2 },
    'save.autosaved': {},
    'save.error': {},
    'save.fallbackMemory': {}
  };

  for (const locale of ['zh-TW', 'en', 'ja']) {
    const unavailable = t('save.translationUnavailable', {}, locale);
    for (const [key, params] of Object.entries(paramsByKey)) {
      const message = t(key, params, locale);
      assert.equal(typeof message, 'string', `${locale} ${key}`);
      assert.ok(message.trim().length > 0, `${locale} ${key} should be non-empty`);
      assert.notEqual(message, unavailable, `${locale} ${key} should not be translationUnavailable`);
      assert.ok(!message.includes('translationUnavailable'), `${locale} ${key}`);
      assert.ok(!message.includes('{'), `${locale} ${key} should interpolate: ${message}`);
    }

    const loaded = t('save.loaded', { slot: 7 }, locale);
    assert.ok(loaded.includes('7'), `${locale} save.loaded should include slot 7: ${loaded}`);

    const migrated = t('save.migrated', { slot: 7, from: 1, to: 2 }, locale);
    assert.ok(migrated.includes('7'), `${locale} save.migrated should include slot 7: ${migrated}`);
    assert.ok(migrated.includes('1'), `${locale} save.migrated should include from 1: ${migrated}`);
    assert.ok(migrated.includes('2'), `${locale} save.migrated should include to 2: ${migrated}`);
  }
});

test('a version 1 database gains the album and keeps every save (#55)', async () => {
  // As the game made it up to v0.2.67: only the saves.
  const indexedDB = new FakeIndexedDB();
  const old = new FakeDatabase();
  old.createObjectStore('saves');
  indexedDB.databases.set('album-test', old);
  indexedDB.versions.set('album-test', 1);
  const envelope = (slot, state) => ({
    id: `slot-${slot}`, slot, appVersion: '0.2.67', saveSchemaVersion: 3, locale: 'en',
    createdAt: 1, updatedAt: 2, playTimeSeconds: 0, state, summary: { population: 1, budget: 1 }
  });
  old.records.get('saves').set('slot-0', envelope(0, { by: 'hand' }));
  old.records.get('saves').set('slot-1', envelope(1, { by: 'itself' }));

  const store = createSaveStore({ indexedDB, databaseName: 'album-test' });
  assert.deepEqual((await store.list()).map(({ state }) => state), [{ by: 'hand' }, { by: 'itself' }]);
  assert.deepEqual(await store.photos.all(), []);
  await store.photos.put({ id: 'a', image: 'one' });
  assert.equal((await store.photos.all()).length, 1);
  assert.equal(store.photos.kept, true);
  await store.photos.clear();
  assert.equal((await store.photos.all()).length, 0);
  assert.equal((await store.list()).length, 2);
});
