import type { ReaderSettings, TextDocument } from './types';

const DB_NAME = 'repeatReaderDB';
const DB_VERSION = 1;
const DOCUMENTS_STORE = 'documents';
const SETTINGS_STORE = 'settings';
const SETTINGS_KEY = 'readerSettings';
const ACTIVE_DOC_KEY = 'activeDocId';

export const DEFAULT_SETTINGS: ReaderSettings = {
  rate: 1.0,
  pauseMs: 500,
  voiceUri: '',
  voiceLang: ''
};

interface SettingEntry<T> {
  key: string;
  value: T;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Opens (or reuses) the repeatReaderDB IndexedDB connection.
 */
export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOCUMENTS_STORE)) {
        const docs = db.createObjectStore(DOCUMENTS_STORE, { keyPath: 'id' });
        docs.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

/**
 * Closes and resets the cached database connection (useful for tests).
 */
export async function closeDb(): Promise<void> {
  if (!dbPromise) {
    return;
  }
  const db = await dbPromise;
  db.close();
  dbPromise = null;
}

export async function listDocuments(): Promise<TextDocument[]> {
  const db = await openDb();
  const tx = db.transaction(DOCUMENTS_STORE, 'readonly');
  const store = tx.objectStore(DOCUMENTS_STORE);
  const items = await requestToPromise(store.getAll() as IDBRequest<TextDocument[]>);
  await transactionDone(tx);
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocument(id: string): Promise<TextDocument | null> {
  const db = await openDb();
  const tx = db.transaction(DOCUMENTS_STORE, 'readonly');
  const store = tx.objectStore(DOCUMENTS_STORE);
  const doc = await requestToPromise(store.get(id) as IDBRequest<TextDocument | undefined>);
  await transactionDone(tx);
  return doc ?? null;
}

export async function saveDocument(doc: TextDocument): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DOCUMENTS_STORE, 'readwrite');
  tx.objectStore(DOCUMENTS_STORE).put(doc);
  await transactionDone(tx);
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DOCUMENTS_STORE, 'readwrite');
  tx.objectStore(DOCUMENTS_STORE).delete(id);
  await transactionDone(tx);
}

export async function loadSettings(): Promise<ReaderSettings> {
  const db = await openDb();
  const tx = db.transaction(SETTINGS_STORE, 'readonly');
  const entry = await requestToPromise(
    tx.objectStore(SETTINGS_STORE).get(SETTINGS_KEY) as IDBRequest<
      SettingEntry<Partial<ReaderSettings>> | undefined
    >
  );
  await transactionDone(tx);

  return {
    rate: typeof entry?.value.rate === 'number' ? entry.value.rate : DEFAULT_SETTINGS.rate,
    pauseMs:
      typeof entry?.value.pauseMs === 'number' ? entry.value.pauseMs : DEFAULT_SETTINGS.pauseMs,
    voiceUri:
      typeof entry?.value.voiceUri === 'string' ? entry.value.voiceUri : DEFAULT_SETTINGS.voiceUri,
    voiceLang:
      typeof entry?.value.voiceLang === 'string' ? entry.value.voiceLang : DEFAULT_SETTINGS.voiceLang
  };
}

export async function saveSettings(settings: ReaderSettings): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SETTINGS_STORE, 'readwrite');
  const entry: SettingEntry<ReaderSettings> = { key: SETTINGS_KEY, value: settings };
  tx.objectStore(SETTINGS_STORE).put(entry);
  await transactionDone(tx);
}

export async function loadActiveDocId(): Promise<string | null> {
  const db = await openDb();
  const tx = db.transaction(SETTINGS_STORE, 'readonly');
  const entry = await requestToPromise(
    tx.objectStore(SETTINGS_STORE).get(ACTIVE_DOC_KEY) as IDBRequest<
      SettingEntry<string> | undefined
    >
  );
  await transactionDone(tx);
  return typeof entry?.value === 'string' ? entry.value : null;
}

export async function saveActiveDocId(docId: string | null): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SETTINGS_STORE, 'readwrite');
  const store = tx.objectStore(SETTINGS_STORE);
  if (docId === null) {
    store.delete(ACTIVE_DOC_KEY);
  } else {
    store.put({ key: ACTIVE_DOC_KEY, value: docId });
  }
  await transactionDone(tx);
}
