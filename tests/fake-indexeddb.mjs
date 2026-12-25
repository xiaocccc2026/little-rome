// Just enough of IndexedDB for src/save.js.
export class FakeRequest {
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

export class FakeDatabase {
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

export class FakeIndexedDB {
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
