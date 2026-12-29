// IndexedDB + localStorage Fallback Persistence for 1,000+ Contacts & Campaign State
(function (global) {
  'use strict';

  const DB_NAME = 'cambridge_connect_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  const LS_PREFIX = 'cambridge_connect_v1_';

  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function saveState(key, value) {
    try {
      const db = await openDb();
      if (db) {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        return true;
      }
    } catch (_e) {
      // Fallback below
    }
    try {
      localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
      return true;
    } catch (_e2) {
      return false;
    }
  }

  async function loadState(key, fallback) {
    try {
      const db = await openDb();
      if (db) {
        const val = await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        });
        if (val !== undefined) return val;
      }
    } catch (_e) {
      // Fallback below
    }
    try {
      const raw = localStorage.getItem(LS_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_e2) {
      return fallback;
    }
  }

  async function removeState(key) {
    try {
      const db = await openDb();
      if (db) {
        await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      }
    } catch (_e) { /* ignore */ }
    try {
      localStorage.removeItem(LS_PREFIX + key);
    } catch (_e2) { /* ignore */ }
  }

  global.CambridgeStorage = {
    saveState,
    loadState,
    removeState
  };
})(window);
