// Website storage: IndexedDB. It needs no special server settings, so it works on GitHub Pages.
// (The phone app uses SQLite, in sqlite.ts. Metro picks this file for web automatically.)
import { Change, Data, emptyData, Table, withDefaults } from '../types';
import { openStore as openFallback } from './preview';
import { Store } from './types';

const TABLES: Table[] = ['plans', 'activities', 'logs', 'weights', 'days'];
const done = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const finish = (tx: IDBTransaction) => new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open('steady', 1);
    req.onupgradeneeded = () => {
      for (const t of TABLES) req.result.createObjectStore(t, { keyPath: 'id' });
      req.result.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
    req.onblocked = () => rej(new Error('blocked'));
  });
}

export async function openStore(): Promise<Store> {
  let db: IDBDatabase;
  try { db = await open(); } catch { return openFallback(); } // private windows can refuse IndexedDB
  return {
    label: 'this browser (IndexedDB)',
    async load() {
      const data: Data = emptyData();
      for (const t of TABLES) data[t] = ((await done(db.transaction(t).objectStore(t).getAll())) as any[]).map((r) => withDefaults(t, r)) as any;
      return data;
    },
    async apply(changes: Change[]) {
      if (!changes.length) return;
      const tx = db.transaction([...new Set(changes.map((c) => c.table))], 'readwrite');
      for (const { table, row } of changes) tx.objectStore(table).put(row);
      await finish(tx);
    },
    async getMeta(key) { return (await done(db.transaction('meta').objectStore('meta').get(key)))?.value ?? ''; },
    async setMeta(key, value) { const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').put({ key, value }); await finish(tx); },
  };
}
