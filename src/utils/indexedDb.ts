import { AgendaEntry, BibleVersion, ProjectionStyle, WorshipItem } from '../types/worship';

const DB_NAME = 'lumenculto_db';
const DB_VERSION = 1;

const STORE_LIBRARY = 'library';
const STORE_STATE = 'app_state';
const STORE_BIBLES = 'bibles';

const LEGACY_ITEMS_KEY = 'lumenculto_items_v1';
const LEGACY_AGENDA_KEY = 'lumenculto_agenda_v1';
const LEGACY_STYLE_KEY = 'lumenculto_style_v1';
const LEGACY_LOGO_KEY = 'lumenculto_logo_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible en este navegador'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_LIBRARY)) {
        db.createObjectStore(STORE_LIBRARY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_BIBLES)) {
        db.createObjectStore(STORE_BIBLES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('No se pudo abrir IndexedDB'));
    };
  });

  return dbPromise;
}

function readLegacyJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function getStateEntry<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, 'readonly');
    const store = tx.objectStore(STORE_STATE);
    const req = store.get(key);
    req.onsuccess = () => {
      const row = req.result as { key: string; value: T } | undefined;
      resolve(row ? row.value : null);
    };
    req.onerror = () => reject(req.error);
  });
}

function putStateEntry<T>(db: IDBDatabase, key: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, 'readwrite');
    tx.objectStore(STORE_STATE).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface HydratedStorage {
  items: WorshipItem[] | null;
  agenda: AgendaEntry[] | null;
  globalStyle: ProjectionStyle | null;
  logoText: string | null;
  bibles: BibleVersion[];
}

export async function hydrateFromIndexedDb(): Promise<HydratedStorage> {
  try {
    const db = await openDb();
    let [items, agenda, globalStyle, logoText, bibles] = await Promise.all([
      getAllFromStore<WorshipItem>(db, STORE_LIBRARY),
      getStateEntry<AgendaEntry[]>(db, 'agenda'),
      getStateEntry<ProjectionStyle>(db, 'globalStyle'),
      getStateEntry<string>(db, 'logoText'),
      getAllFromStore<BibleVersion>(db, STORE_BIBLES),
    ]);

    // Seamless one-time migration from legacy localStorage if IndexedDB is empty
    if (items.length === 0) {
      const legacyItems = readLegacyJson<WorshipItem[]>(LEGACY_ITEMS_KEY);
      if (legacyItems && legacyItems.length > 0) {
        items = legacyItems;
        await saveLibraryItems(legacyItems);
      }
    }
    if (!agenda) {
      const legacyAgenda = readLegacyJson<AgendaEntry[]>(LEGACY_AGENDA_KEY);
      if (legacyAgenda) {
        agenda = legacyAgenda;
        await saveAppState('agenda', legacyAgenda);
      }
    }
    if (!globalStyle) {
      const legacyStyle = readLegacyJson<ProjectionStyle>(LEGACY_STYLE_KEY);
      if (legacyStyle) {
        globalStyle = legacyStyle;
        await saveAppState('globalStyle', legacyStyle);
      }
    }
    if (!logoText) {
      const legacyLogo = readLegacyJson<string>(LEGACY_LOGO_KEY);
      if (legacyLogo) {
        logoText = legacyLogo;
        await saveAppState('logoText', legacyLogo);
      }
    }

    return {
      items: items.length > 0 ? items : null,
      agenda,
      globalStyle,
      logoText,
      bibles,
    };
  } catch {
    return {
      items: readLegacyJson<WorshipItem[]>(LEGACY_ITEMS_KEY),
      agenda: readLegacyJson<AgendaEntry[]>(LEGACY_AGENDA_KEY),
      globalStyle: readLegacyJson<ProjectionStyle>(LEGACY_STYLE_KEY),
      logoText: readLegacyJson<string>(LEGACY_LOGO_KEY),
      bibles: [],
    };
  }
}

export async function saveLibraryItems(items: WorshipItem[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LIBRARY, 'readwrite');
      const store = tx.objectStore(STORE_LIBRARY);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to localStorage for resilience
    try {
      localStorage.setItem(LEGACY_ITEMS_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }
}

export async function saveAppState<T>(
  key: 'agenda' | 'globalStyle' | 'logoText',
  value: T
): Promise<void> {
  try {
    const db = await openDb();
    await putStateEntry(db, key, value);
  } catch {
    const legacyKey =
      key === 'agenda'
        ? LEGACY_AGENDA_KEY
        : key === 'globalStyle'
        ? LEGACY_STYLE_KEY
        : LEGACY_LOGO_KEY;
    try {
      localStorage.setItem(legacyKey, JSON.stringify(value));
    } catch {
      // Ignore
    }
  }
}

export async function saveBibleVersion(bible: BibleVersion): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BIBLES, 'readwrite');
    tx.objectStore(STORE_BIBLES).put(bible);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBibleVersion(bibleId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BIBLES, 'readwrite');
    tx.objectStore(STORE_BIBLES).delete(bibleId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
