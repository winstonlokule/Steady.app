// Stand-in storage for the single-file browser preview (no SQLite there).
import { Change, Data, emptyData } from '../types';
import { Store } from './types';

const KEY = 'steady-preview';
const memory: Record<string, string> = {};
const read = (k: string) => { try { return localStorage.getItem(k) ?? memory[k] ?? ''; } catch { return memory[k] ?? ''; } };
const write = (k: string, v: string) => { memory[k] = v; try { localStorage.setItem(k, v); } catch {} };

export async function openStore(): Promise<Store> {
  const load = async (): Promise<Data> => { try { return { ...emptyData(), ...JSON.parse(read(KEY) || '{}') }; } catch { return emptyData(); } };
  return {
    label: 'this browser (preview storage)',
    load,
    async apply(changes: Change[]) {
      const data = await load();
      for (const { table, row } of changes) {
        data[table] = [...(data[table] as any[]).filter((r) => r.id !== row.id), row] as any;
      }
      write(KEY, JSON.stringify(data));
    },
    async getMeta(k) { return read(`${KEY}:${k}`); },
    async setMeta(k, v) { write(`${KEY}:${k}`, v); },
  };
}
