// expo-sqlite storage (Android, iOS, and web through SQLite WASM).
import * as SQLite from 'expo-sqlite';
import { Change, Data, emptyData, Table } from '../types';
import { Store } from './types';

const TEXT = 'TEXT NOT NULL DEFAULT \'\'';
const INT = 'INTEGER NOT NULL DEFAULT 0';
const COLUMNS: Record<Table, Record<string, string>> = {
  plans: { name: TEXT, kind: TEXT, starts: TEXT, breakFrom: TEXT, breakTo: TEXT, position: INT },
  activities: { unit: TEXT, planId: TEXT, name: TEXT, section: TEXT, target: TEXT, changes: TEXT, repeat: TEXT, days: TEXT, fromDay: INT, date: TEXT, since: TEXT, weighted: INT, position: INT },
  logs: { date: TEXT, activityId: TEXT, planId: TEXT, name: TEXT, status: TEXT, actual: TEXT, kg: 'REAL', minutes: 'REAL', sets: 'REAL', amount: 'REAL', unit: TEXT },
  weights: { date: TEXT, kg: 'REAL NOT NULL' },
  days: { date: TEXT, energy: INT, notes: TEXT },
};
const q = (s: string) => `"${s}"`;
const colsOf = (t: Table) => ['id', ...Object.keys(COLUMNS[t]), 'updatedAt', 'deleted'];

export async function openStore(): Promise<Store> {
  const db = await SQLite.openDatabaseAsync('steady.db');
  for (const t of Object.keys(COLUMNS) as Table[]) {
    const cols = Object.entries(COLUMNS[t]).map(([n, type]) => `${q(n)} ${type}`).join(', ');
    await db.execAsync(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, ${cols}, updatedAt INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)`);
  }
  // Databases made by an earlier version get any new columns added.
  for (const t of Object.keys(COLUMNS) as Table[]) {
    const have = new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name));
    for (const [n, type] of Object.entries(COLUMNS[t])) if (!have.has(n)) await db.execAsync(`ALTER TABLE ${t} ADD COLUMN ${q(n)} ${type}`);
  }
  await db.execAsync(`CREATE INDEX IF NOT EXISTS logs_date ON logs(date);
    CREATE INDEX IF NOT EXISTS logs_activity ON logs(activityId);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);

  // One transaction at a time: a text box commit and a button tap arrive almost together.
  let queue: Promise<unknown> = Promise.resolve();

  return {
    label: 'SQLite database on this device',
    async load() {
      const data: Data = emptyData();
      for (const t of Object.keys(COLUMNS) as Table[]) data[t] = (await db.getAllAsync(`SELECT * FROM ${t}`)) as any;
      return data;
    },
    apply(changes: Change[]) {
      const run = () => db.withTransactionAsync(async () => {
        for (const { table, row } of changes) {
          const cols = colsOf(table);
          await db.runAsync(
            `INSERT OR REPLACE INTO ${table} (${cols.map(q).join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
            cols.map((c) => (row as any)[c] ?? (COLUMNS[table][c]?.startsWith('TEXT') ? (c === 'unit' && table === 'activities' ? 'reps' : '') : COLUMNS[table][c]?.startsWith('INTEGER') ? 0 : null)),
          );
        }
      });
      const result = queue.then(run);
      queue = result.catch(() => {});
      return result;
    },
    async getMeta(key) {
      return (await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key))?.value ?? '';
    },
    async setMeta(key, value) {
      await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
    },
  };
}
