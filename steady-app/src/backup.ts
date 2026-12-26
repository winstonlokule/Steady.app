import { isDate } from './dates';
import { logId, live } from './rules';
import { newActivity, slug, STEADY_ID, ROUTINE_ID } from './seed';
import { Change, Data, emptyData, Status, Table, withDefaults } from './types';

export const TABLES: Table[] = ['plans', 'activities', 'logs', 'weights', 'days'];
export const exportJson = (data: Data) => JSON.stringify({ app: 'STEADY', v: 3, exported: new Date().toISOString(), data });

/** Rows from `incoming` that are new or newer than what we have. Newest updatedAt wins. */
export function newer(current: Data, incoming: Data): Change[] {
  const out: Change[] = [];
  for (const t of TABLES) {
    const have = new Map((current[t] as { id: string; updatedAt: number }[]).map((r) => [r.id, r.updatedAt]));
    for (const row of incoming[t] ?? []) {
      const at = have.get(row.id);
      if (at === undefined || row.updatedAt > at) out.push({ table: t, row: withDefaults(t, row) } as Change);
    }
  }
  return out;
}

const HABITS: Record<string, string> = { iron: 'iron-clothes', shoes: 'brush-shoes', sleep: 'in-bed-by-23-00' };

/** Converts a backup from the single-file STEADY web app (v1 or v2). */
function fromLegacy(o: any, current: Data): Change[] {
  const out: Change[] = [];
  const acts = [...current.activities];
  const byName = new Map(live(acts).filter((a) => a.planId === STEADY_ID).map((a) => [a.name, a]));
  for (const [date, s] of Object.entries<any>(o.sessions ?? {})) {
    if (!isDate(date)) continue;
    const updatedAt = Number(s._t || s.ts) || 1;
    for (const e of s.ex ?? []) {
      const status: Status | '' = e.s || (e.d || e.kg != null ? 'done' : '');
      if (!status || !e.n) continue;
      let a = byName.get(e.n);
      if (!a) {
        // Something no longer in the plan: keep its history without scheduling it.
        a = newActivity(STEADY_ID, acts.length, { id: `${STEADY_ID}:${slug(e.n)}`, name: e.n, section: 'Workout', days: '', updatedAt });
        acts.push(a); byName.set(e.n, a); out.push({ table: 'activities', row: a });
      }
      out.push({ table: 'logs', row: { id: logId(date, a.id), date, activityId: a.id, planId: a.planId, name: a.name, status, actual: String(e.d ?? ''), kg: e.kg ?? null, sets: null, amount: null, unit: '', minutes: null, updatedAt, deleted: 0 } });
    }
    for (const [key, name] of Object.entries(HABITS)) {
      const a = current.activities.find((x) => x.id === `${ROUTINE_ID}:${name}`);
      if (a && s.habits?.[key]) out.push({ table: 'logs', row: { id: logId(date, a.id), date, activityId: a.id, planId: a.planId, name: a.name, status: 'done', actual: '', kg: null, sets: null, amount: null, unit: '', minutes: null, updatedAt, deleted: 0 } });
    }
    if (s.energy || s.notes) out.push({ table: 'days', row: { id: date, date, energy: Number(s.energy) || 0, notes: String(s.notes ?? ''), updatedAt, deleted: 0 } });
  }
  for (const [date, c] of Object.entries<any>(o.checkins ?? {})) {
    if (isDate(date) && c.kg != null) out.push({ table: 'weights', row: { id: date, date, kg: Number(c.kg), updatedAt: Number(c._t || c.ts) || 1, deleted: 0 } });
  }
  const set = o.settings;
  const p = current.plans.find((x) => x.id === STEADY_ID);
  if (p && set?.start && isDate(set.start)) {
    out.push({ table: 'plans', row: { ...p, starts: set.start, breakFrom: set.brk?.from ?? p.breakFrom, breakTo: set.brk?.to ?? p.breakTo, updatedAt: Date.now() } });
  }
  return out;
}

/** Reads a current-format (v3) backup. Throws a plain message if it is not one. */
export function readBackup(text: string): Data {
  let o: any;
  try { o = JSON.parse(text); } catch { throw new Error('That text is not valid JSON.'); }
  if (o?.app !== 'STEADY') throw new Error('That is not a STEADY backup.');
  if (o.v !== 3) throw new Error('That backup is from the old STEADY page. Use Restore to bring it in.');
  const d = { ...emptyData(), ...o.data } as Data;
  if (!TABLES.every((t) => Array.isArray(d[t]) && d[t].every((r) => typeof r?.id === 'string' && typeof r.updatedAt === 'number'))) {
    throw new Error('This backup file is damaged.');
  }
  return d;
}

export function importJson(text: string, current: Data): Change[] {
  let o: any;
  try { o = JSON.parse(text); } catch { throw new Error('That text is not valid JSON.'); }
  if (o?.app !== 'STEADY') throw new Error('That is not a STEADY backup.');
  if (o.v === 3) return newer(current, readBackup(text));
  if (typeof o.sessions !== 'object') throw new Error('This backup has no sessions in it.');
  // Never replace something edited here more recently than the backup.
  const have = new Map(TABLES.flatMap((t) => (current[t] as { id: string; updatedAt: number }[]).map((r) => [`${t}/${r.id}`, r.updatedAt] as const)));
  return fromLegacy(o, current).filter((c) => c.table === 'plans' || (have.get(`${c.table}/${c.row.id}`) ?? -1) < c.row.updatedAt);
}
