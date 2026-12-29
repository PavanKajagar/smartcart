import { SmartCartState } from '../types';

const DB_NAME = 'smartcart_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'smartcart_state_v1';
const LS_KEY = 'smartcart_state_backup_v1';

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadPersistedState(): Promise<SmartCartState | null> {
  // Prefer IndexedDB first, fallback to localStorage backup
  try {
    const db = await openDB();
    if (db) {
      const result = await new Promise<SmartCartState | undefined>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
          req.onsuccess = () => resolve(req.result as SmartCartState | undefined);
          req.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      });
      if (result && result.activeSession && result.settings) {
        return result;
      }
    }
  } catch {
    // Fall through to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SmartCartState;
    if (parsed && parsed.activeSession && parsed.settings) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function savePersistedState(state: SmartCartState): Promise<void> {
  // Synchronous write-through backup to localStorage so rapid tab closes never lose data
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or restricted storage
  }

  // Primary IndexedDB persistence
  try {
    const db = await openDB();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(state, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } catch {
    // Silent fallback — localStorage backup already wrote
  }
}

export function exportStateAsJson(state: SmartCartState): void {
  const payload = {
    app: 'SmartCart',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `smartcart-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateImportedState(raw: string): SmartCartState {
  const parsed = JSON.parse(raw);
  const candidate = parsed && parsed.data ? parsed.data : parsed;
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    !candidate.activeSession ||
    !Array.isArray(candidate.activeSession.items) ||
    !candidate.settings
  ) {
    throw new Error('Invalid SmartCart backup file. Please choose a valid JSON export.');
  }
  return {
    activeSession: candidate.activeSession,
    savedLists: Array.isArray(candidate.savedLists) ? candidate.savedLists : [],
    history: Array.isArray(candidate.history) ? candidate.history : [],
    frequentProducts: Array.isArray(candidate.frequentProducts) ? candidate.frequentProducts : [],
    comparisons: Array.isArray(candidate.comparisons) ? candidate.comparisons : [],
    settings: candidate.settings,
  };
}
