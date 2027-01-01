// Browser cache for manifest definition tables, keyed by Bungie's manifest version.
// Best effort only: any storage failure (private window, blocked or cleared site data,
// quota) falls back to downloading, so the app never depends on it.

const DB_NAME = 'd2-seal-tracker';
const STORE = 'definitions';

interface CachedTable {
  /** Bungie's manifest version the table was downloaded for. */
  version: string;
  data: unknown;
}

/** Returns the cached table if it was stored for this manifest version, else downloads and caches it. */
export async function cachedDefinitionTable<T>(
  table: string,
  manifestVersion: string,
  download: () => Promise<T>,
): Promise<T> {
  const db = await openDb();
  if (db) {
    const cached = await read(db, table);
    if (cached?.version === manifestVersion) return cached.data as T;
  }
  const data = await download();
  // One entry per table name, so a new manifest version replaces the old one.
  if (db) void write(db, table, { version: manifestVersion, data });
  return data;
}

let dbPromise: Promise<IDBDatabase | undefined> | undefined;

function openDb(): Promise<IDBDatabase | undefined> {
  dbPromise ??= new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(undefined);
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
      request.onblocked = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
  return dbPromise;
}

function read(db: IDBDatabase, key: string): Promise<CachedTable | undefined> {
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result as CachedTable | undefined);
      request.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

function write(db: IDBDatabase, key: string, value: CachedTable): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
