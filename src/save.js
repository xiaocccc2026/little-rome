const DATABASE_NAME = 'little-rome';
// 2 = with the album's pictures (#55). The saves stay as they were.
const DATABASE_VERSION = 2;
const SAVE_STORE = 'saves';
const PHOTO_STORE = 'photos';
const EXPORT_FORMAT = 'little-rome-save';
const EXPORT_VERSION = 1;
// 3 = the whole city (src/city-save.js); older saves held a few numbers.
const SAVE_SCHEMA_VERSION = 3;
const SUPPORTED_LOCALES = Object.freeze(['zh-TW', 'en', 'ja']);

const MESSAGES = Object.freeze({
  'zh-TW': Object.freeze({
    'save.saved': '已儲存第 {slot} 個存檔。',
    'save.deleted': '已刪除第 {slot} 個存檔。',
    'save.storageUnavailable': '瀏覽器儲存空間無法使用；目前進度僅保留在記憶體中。',
    'save.notFound': '找不到第 {slot} 個存檔。',
    'save.slotOccupied': '第 {slot} 個存檔已有資料；請確認覆寫。',
    'save.invalidImport': '存檔檔案無效或格式不受支援。',
    'save.unsupportedSchema': '此存檔版本不受支援。',
    'save.translationUnavailable': '此訊息目前無法顯示。',
    'save.loaded': '已讀取第 {slot} 個存檔。',
    'save.migrated': '第 {slot} 個存檔已從版本 {from} 遷移至版本 {to}。',
    'save.autosaved': '已自動儲存。',
    'save.error': '存檔操作發生錯誤。',
    'save.fallbackMemory': '儲存空間無法使用，改用記憶體模式。'
  }),
  en: Object.freeze({
    'save.saved': 'Saved slot {slot}.',
    'save.deleted': 'Deleted slot {slot}.',
    'save.storageUnavailable': 'Browser storage is unavailable; progress is kept in memory only.',
    'save.notFound': 'Save slot {slot} was not found.',
    'save.slotOccupied': 'Save slot {slot} already contains data; confirm before overwriting.',
    'save.invalidImport': 'The save file is invalid or uses an unsupported format.',
    'save.unsupportedSchema': 'This save version is not supported.',
    'save.translationUnavailable': 'This message is unavailable.',
    'save.loaded': 'Loaded save slot {slot}.',
    'save.migrated': 'Save slot {slot} migrated from version {from} to version {to}.',
    'save.autosaved': 'Auto-saved successfully.',
    'save.error': 'A save error occurred.',
    'save.fallbackMemory': 'Storage unavailable; using memory mode.'
  }),
  ja: Object.freeze({
    'save.saved': 'スロット {slot} に保存しました。',
    'save.deleted': 'スロット {slot} を削除しました。',
    'save.storageUnavailable': 'ブラウザーのストレージを利用できません。進行状況はメモリー内のみ保持されます。',
    'save.notFound': 'スロット {slot} のセーブデータが見つかりません。',
    'save.slotOccupied': 'スロット {slot} には既にデータがあります。上書きを確認してください。',
    'save.invalidImport': 'セーブファイルが無効か、未対応の形式です。',
    'save.unsupportedSchema': 'このセーブのバージョンには対応していません。',
    'save.translationUnavailable': 'このメッセージは表示できません。',
    'save.loaded': 'スロット {slot} のセーブデータを読み込みました。',
    'save.migrated': 'スロット {slot} のセーブデータをバージョン {from} からバージョン {to} に移行しました。',
    'save.autosaved': '自動保存しました。',
    'save.error': 'セーブ操作でエラーが発生しました。',
    'save.fallbackMemory': 'ストレージを利用できないため、メモリーモードを使用します。'
  })
});

let activeLocale = 'en';

function canonicalLocale(locale) {
  if (typeof locale !== 'string') return null;
  const parts = locale.trim().replace(/_/g, '-').split('-');
  const language = parts[0].toLowerCase();
  if (language === 'zh') {
    const subtags = parts.slice(1);
    const script = subtags.find((part) => part.length === 4)?.toLowerCase();
    const region = subtags.find((part) => part.length === 2 || /^\d{3}$/.test(part));
    if (parts.length === 1 || script === 'hant' || region?.toLowerCase() === 'tw') {
      return 'zh-TW';
    }
    return null;
  }
  if (language === 'en') return 'en';
  if (language === 'ja') return 'ja';
  return null;
}

function setLocale(locale) {
  const canonical = canonicalLocale(locale);
  if (!canonical) throw new RangeError(`Unsupported locale: ${locale}`);
  activeLocale = canonical;
  return activeLocale;
}

function getLocale() {
  return activeLocale;
}

function t(key, params = {}, locale = activeLocale) {
  if (params === null || typeof params !== 'object' || Array.isArray(params)) {
    throw new TypeError('Translation parameters must be an object');
  }
  const canonical = canonicalLocale(locale) || 'en';
  const localized = Object.prototype.hasOwnProperty.call(MESSAGES[canonical], key)
    ? MESSAGES[canonical][key]
    : undefined;
  const fallback = Object.prototype.hasOwnProperty.call(MESSAGES.en, key)
    ? MESSAGES.en[key]
    : undefined;
  const message = localized || fallback ||
    MESSAGES[canonical]['save.translationUnavailable'];
  return message.replace(/\{([^{}]+)\}/g, (placeholder, name) => {
    if (!Object.prototype.hasOwnProperty.call(params, name)) return '';
    const value = params[name];
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value) || '';
    return String(value);
  });
}

function assertSlot(slot) {
  if (!Number.isSafeInteger(slot) || slot < 0) {
    throw new RangeError('Save slot must be a non-negative safe integer');
  }
}

function assertPositiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive safe integer`);
  }
}

function copyJson(value, message) {
  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new TypeError('Value is not JSON serializable');
    return JSON.parse(serialized);
  } catch (error) {
    throw new TypeError(message, { cause: error });
  }
}

function validateTime(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
}

function makeError(message) {
  return new Error(message);
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

function statePopulation(state) {
  if (!state || typeof state !== 'object') return undefined;
  if (state.population !== undefined) return state.population;
  if (state.city && state.city.population !== undefined) return state.city.population;
  if (state.summary && state.summary.population !== undefined) return state.summary.population;
  return undefined;
}

function stateBudget(state) {
  if (!state || typeof state !== 'object') return undefined;
  if (state.budget !== undefined) return state.budget;
  if (state.city && state.city.budget !== undefined) return state.city.budget;
  if (state.treasury !== undefined) return state.treasury;
  if (state.city && state.city.treasury !== undefined) return state.city.treasury;
  if (state.summary && state.summary.budget !== undefined) return state.summary.budget;
  return undefined;
}

function extractSummary(state, metadata = {}) {
  const meta = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {};
  const metaSummary = meta.summary && typeof meta.summary === 'object' && !Array.isArray(meta.summary)
    ? meta.summary : null;
  const population = metaSummary && metaSummary.population !== undefined
    ? metaSummary.population
    : (meta.population !== undefined ? meta.population : statePopulation(state));
  const budget = metaSummary && metaSummary.budget !== undefined
    ? metaSummary.budget
    : (meta.budget !== undefined ? meta.budget : stateBudget(state));
  return { population: finiteOrNull(population), budget: finiteOrNull(budget) };
}

function openDatabase(indexedDB, name) {
  return new Promise((resolve, reject) => {
    let request;
    try {
      request = indexedDB.open(name, DATABASE_VERSION);
    } catch (error) {
      reject(error);
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      const store = database.objectStoreNames.contains(SAVE_STORE)
        ? request.transaction.objectStore(SAVE_STORE)
        : database.createObjectStore(SAVE_STORE, { keyPath: 'id' });
      if (!store.indexNames.contains('slot')) {
        store.createIndex('slot', 'slot', { unique: true });
      }
      if (!store.indexNames.contains('updatedAt')) {
        store.createIndex('updatedAt', 'updatedAt');
      }
      if (!database.objectStoreNames.contains(PHOTO_STORE)) {
        database.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || makeError('Could not open save database'));
    request.onblocked = () => reject(makeError('Opening the save database was blocked'));
  });
}

function transact(database, mode, operation, storeName = SAVE_STORE) {
  return new Promise((resolve, reject) => {
    let transaction;
    let result;
    let failure;
    try {
      transaction = database.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(
        failure || transaction.error || makeError('Save transaction was aborted')
      );
      operation(store, (value) => { result = value; }, (error) => {
        failure = error;
        try {
          transaction.abort();
        } catch {
          reject(error);
        }
      });
    } catch (error) {
      if (transaction) {
        failure = error;
        try {
          transaction.abort();
          return;
        } catch {
          // Reject below if the transaction cannot be aborted.
        }
      }
      reject(error);
    }
  });
}

function migrateEnvelope(saved) {
  const copied = copyJson(saved, 'Could not copy saved data');
  if (copied.saveSchemaVersion < SAVE_SCHEMA_VERSION) {
    copied.migratedFrom = copied.saveSchemaVersion;
    copied.saveSchemaVersion = SAVE_SCHEMA_VERSION;
    copied.summary = extractSummary(copied.state, copied);
  } else {
    if (!copied.summary || typeof copied.summary !== 'object' || Array.isArray(copied.summary)) {
      copied.summary = extractSummary(copied.state, copied);
    } else {
      copied.summary = {
        population: finiteOrNull(copied.summary.population),
        budget: finiteOrNull(copied.summary.budget)
      };
    }
  }
  return copied;
}

function createSaveStore(options = {}) {
  const {
    databaseName = DATABASE_NAME,
    indexedDB: indexedDBOption,
    appVersion = '0.1.0',
    saveSchemaVersion = SAVE_SCHEMA_VERSION,
    locale: initialLocale = activeLocale,
    now = () => Date.now()
  } = options;
  if (typeof databaseName !== 'string' || databaseName.length === 0) {
    throw new TypeError('databaseName must be a non-empty string');
  }
  if (typeof appVersion !== 'string' || appVersion.length === 0) {
    throw new TypeError('appVersion must be a non-empty string');
  }
  assertPositiveInteger(saveSchemaVersion, 'saveSchemaVersion');
  if (typeof now !== 'function') throw new TypeError('now must be a function');
  const locale = canonicalLocale(initialLocale);
  if (!locale) throw new RangeError(`Unsupported locale: ${initialLocale}`);

  const indexedDB = indexedDBOption === undefined
    ? globalThis.indexedDB
    : indexedDBOption;

  let backend = indexedDB ? 'indexeddb' : 'memory';
  let fallbackReason = null;

  const memory = new Map();
  let currentLocale = locale;

  const databasePromise = indexedDB
    ? openDatabase(indexedDB, databaseName).catch((error) => {
        backend = 'memory';
        fallbackReason = error && error.message ? error.message : 'open failed';
        return null;
      })
    : Promise.resolve(null);

  function timestamp() {
    const value = now();
    validateTime(value, 'now()');
    return value;
  }

  function idFor(slot) {
    return `slot-${slot}`;
  }

  function validateAndCopyState(state) {
    return copyJson(state, 'Save state must be JSON serializable');
  }

  function normalizeLoaded(saved) {
    if (!saved) return null;
    return migrateEnvelope(saved);
  }

  function save(slot, state, metadata = {}) {
    assertSlot(slot);
    if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) {
      throw new TypeError('Save metadata must be an object');
    }
    const copiedState = validateAndCopyState(state);
    const saveLocale = canonicalLocale(metadata.locale || currentLocale);
    if (!saveLocale) throw new RangeError(`Unsupported locale: ${metadata.locale}`);
    const version = metadata.saveSchemaVersion === undefined
      ? saveSchemaVersion
      : metadata.saveSchemaVersion;
    assertPositiveInteger(version, 'saveSchemaVersion');
    const saveAppVersion = metadata.appVersion === undefined ? appVersion : metadata.appVersion;
    if (typeof saveAppVersion !== 'string' || saveAppVersion.length === 0) {
      throw new TypeError('appVersion must be a non-empty string');
    }
    const playTimeSeconds = metadata.playTimeSeconds === undefined
      ? 0
      : metadata.playTimeSeconds;
    validateTime(playTimeSeconds, 'playTimeSeconds');

    const summary = extractSummary(copiedState, metadata);

    return databasePromise.then((database) => {
      if (!database) {
        const existing = memory.get(slot);
        const createdAt = existing ? existing.createdAt : timestamp();
        const updatedAt = Math.max(timestamp(), existing ? existing.updatedAt + 1 : createdAt);
        const envelope = {
          id: idFor(slot),
          slot,
          appVersion: saveAppVersion,
          saveSchemaVersion: version,
          locale: saveLocale,
          createdAt,
          updatedAt,
          playTimeSeconds,
          state: copiedState,
          summary
        };
        memory.set(slot, envelope);
        return copyJson(envelope, 'Could not copy saved data');
      }

      return transact(database, 'readwrite', (store, setResult) => {
        const lookup = store.get(idFor(slot));
        lookup.onsuccess = () => {
          const existing = lookup.result;
          const createdAt = existing ? existing.createdAt : timestamp();
          const updatedAt = Math.max(timestamp(), existing ? existing.updatedAt + 1 : createdAt);
          const envelope = {
            id: idFor(slot),
            slot,
            appVersion: saveAppVersion,
            saveSchemaVersion: version,
            locale: saveLocale,
            createdAt,
            updatedAt,
            playTimeSeconds,
            state: copiedState,
            summary
          };
          const write = store.put(envelope);
          write.onsuccess = () => setResult(copyJson(envelope, 'Could not copy saved data'));
        };
      });
    });
  }

  function load(slot) {
    assertSlot(slot);
    return databasePromise.then((database) => {
      if (!database) {
        const saved = memory.get(slot);
        return saved ? normalizeLoaded(copyJson(saved, 'Could not copy saved data')) : null;
      }
      return transact(database, 'readonly', (store, setResult) => {
        const request = store.get(idFor(slot));
        request.onsuccess = () => setResult(
          request.result ? normalizeLoaded(copyJson(request.result, 'Could not copy saved data')) : null
        );
      });
    });
  }

  function list() {
    return databasePromise.then((database) => {
      if (!database) {
        return [...memory.values()]
          .sort((left, right) => left.slot - right.slot)
          .map((saved) => normalizeLoaded(copyJson(saved, 'Could not copy saved data')));
      }
      return transact(database, 'readonly', (store, setResult) => {
        const request = store.getAll();
        request.onsuccess = () => setResult(
          request.result
            .sort((left, right) => left.slot - right.slot)
            .map((saved) => normalizeLoaded(copyJson(saved, 'Could not copy saved data')))
        );
      });
    });
  }

  function remove(slot) {
    assertSlot(slot);
    return databasePromise.then((database) => {
      if (!database) return memory.delete(slot);
      return transact(database, 'readwrite', (store, setResult) => {
        const lookup = store.get(idFor(slot));
        lookup.onsuccess = () => {
          setResult(Boolean(lookup.result));
          if (lookup.result) store.delete(idFor(slot));
        };
      });
    });
  }

  async function exportSave(slot) {
    assertSlot(slot);
    const saved = await load(slot);
    if (!saved) throw makeError(t('save.notFound', { slot }, currentLocale));
    return JSON.stringify({
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      save: saved
    });
  }

  function parseImport(input) {
    let payload;
    try {
      payload = typeof input === 'string' ? JSON.parse(input) : input;
    } catch {
      throw makeError(t('save.invalidImport', {}, currentLocale));
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
        payload.format !== EXPORT_FORMAT || payload.version !== EXPORT_VERSION) {
      throw makeError(t('save.invalidImport', {}, currentLocale));
    }
    const saved = payload.save;
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) ||
        !Number.isSafeInteger(saved.slot) || saved.slot < 0 ||
        typeof saved.appVersion !== 'string' || saved.appVersion.length === 0 ||
        !Number.isSafeInteger(saved.saveSchemaVersion) ||
        !Number.isFinite(saved.createdAt) || saved.createdAt < 0 ||
        !Number.isFinite(saved.updatedAt) || saved.updatedAt < 0 ||
        !Number.isFinite(saved.playTimeSeconds) || saved.playTimeSeconds < 0 ||
        !canonicalLocale(saved.locale) ||
        !Object.prototype.hasOwnProperty.call(saved, 'state')) {
      throw makeError(t('save.invalidImport', {}, currentLocale));
    }
    if (saved.saveSchemaVersion < 1 || saved.saveSchemaVersion > SAVE_SCHEMA_VERSION) {
      throw makeError(t('save.unsupportedSchema', {}, currentLocale));
    }
    return saved;
  }

  async function importSave(input, { slot, overwrite = false } = {}) {
    const source = parseImport(input);
    const targetSlot = slot === undefined ? source.slot : slot;
    assertSlot(targetSlot);
    if (typeof overwrite !== 'boolean') throw new TypeError('overwrite must be a boolean');
    const state = validateAndCopyState(source.state);
    const migrated = source.saveSchemaVersion < SAVE_SCHEMA_VERSION;
    const importedVersion = migrated ? SAVE_SCHEMA_VERSION : source.saveSchemaVersion;
    const imported = {
      id: idFor(targetSlot),
      slot: targetSlot,
      appVersion: source.appVersion,
      saveSchemaVersion: importedVersion,
      locale: canonicalLocale(source.locale),
      createdAt: source.createdAt,
      updatedAt: Math.max(timestamp(), source.updatedAt),
      playTimeSeconds: source.playTimeSeconds,
      state,
      summary: extractSummary(state, source),
      ...(migrated ? { migratedFrom: source.saveSchemaVersion } : {})
    };

    const database = await databasePromise;
    if (!database) {
      if (!overwrite && memory.has(targetSlot)) {
        throw makeError(t('save.slotOccupied', { slot: targetSlot }, currentLocale));
      }
      memory.set(targetSlot, imported);
      return copyJson(imported, 'Could not copy imported data');
    }
    return transact(database, 'readwrite', (store, setResult, fail) => {
      const lookup = store.get(idFor(targetSlot));
      lookup.onsuccess = () => {
        if (lookup.result && !overwrite) {
          fail(makeError(t('save.slotOccupied', { slot: targetSlot }, currentLocale)));
          return;
        }
        const write = store.put(imported);
        write.onsuccess = () => setResult(copyJson(imported, 'Could not copy imported data'));
      };
    });
  }

  function setStoreLocale(value) {
    const canonical = canonicalLocale(value);
    if (!canonical) throw new RangeError(`Unsupported locale: ${value}`);
    currentLocale = canonical;
    return currentLocale;
  }

  // The album's pictures (#55), each { id, image, ... }. `kept` is false when
  // the browser stores nothing: they are gone once the page closes.
  const photoMemory = new Map();
  const withPhotos = (mode, inMemory, operation) => databasePromise.then((database) => (
    database ? transact(database, mode, operation, PHOTO_STORE) : inMemory()));
  const photos = {
    get kept() { return backend === 'indexeddb'; },
    all: () => withPhotos('readonly', () => [...photoMemory.values()], (store, setResult) => {
      const request = store.getAll();
      request.onsuccess = () => setResult(request.result);
    }),
    put: (photo) => withPhotos('readwrite', () => { photoMemory.set(photo.id, photo); }, (store) => { store.put(photo); }),
    remove: (id) => withPhotos('readwrite', () => { photoMemory.delete(id); }, (store) => { store.delete(id); }),
    clear: () => withPhotos('readwrite', () => photoMemory.clear(), (store) => { store.clear(); })
  };

  return {
    photos,
    get backend() { return backend; },
    get storageFallback() { return backend === 'memory' && !!indexedDB; },
    get fallbackReason() { return fallbackReason; },
    save,
    load,
    list,
    delete: remove,
    exportSave,
    importSave,
    getLocale: () => currentLocale,
    setLocale: setStoreLocale,
    t: (key, params = {}) => t(key, params, currentLocale),
    async close() {
      const database = await databasePromise;
      if (database) database.close();
    }
  };
}

export {
  DATABASE_NAME,
  SAVE_SCHEMA_VERSION,
  SUPPORTED_LOCALES,
  createSaveStore,
  getLocale,
  setLocale,
  t
};
