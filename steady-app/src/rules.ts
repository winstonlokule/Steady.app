import { addDays, diffDays, weekday } from './dates';
import { Activity, Data, Log, Plan, Unit } from './types';

export const CYCLE_LEN = 49;
/** Names for the days of the built-in STEADY loop. */
export const LOOP_NAMES = ['Bodyweight A', 'Weights A', 'Holds A', 'Bodyweight B', 'Weights B', 'Holds B', 'Rest'];
export const PHASES = ['Masculine', 'Feminine', 'Alignment']; // days 1-21, 22-42, 43-49
export const phaseOf = (day: number) => PHASES[day <= 21 ? 0 : day <= 42 ? 1 : 2];

export const startsOf = (p: Plan) => p.starts.split(',').filter(Boolean).sort();
const hasBreak = (p: Plan) => !!p.breakFrom && !!p.breakTo && p.breakTo >= p.breakFrom;
export const inBreak = (p: Plan, date: string) => hasBreak(p) && date >= p.breakFrom && date <= p.breakTo;

/** Rest-week days falling in [from, to). */
function breakDays(p: Plan, from: string, to: string) {
  if (!hasBreak(p)) return 0;
  const a = p.breakFrom > from ? p.breakFrom : from;
  const end = addDays(p.breakTo, 1);
  const b = end < to ? end : to;
  return Math.max(0, diffDays(a, b));
}

export interface Position { cycle: number; day: number; anchor: string }

/**
 * Where a date sits in a STEADY plan. The 49 days repeat from the latest start date
 * on or before `date`; earlier start dates keep their own cycle numbers.
 */
export function position(p: Plan, date: string): Position | null {
  const starts = startsOf(p);
  if (!starts.length || date < starts[0] || inBreak(p, date)) return null;
  let cycles = 0;
  let i = 0;
  while (i + 1 < starts.length && starts[i + 1] <= date) {
    const len = diffDays(starts[i], starts[i + 1]) - breakDays(p, starts[i], starts[i + 1]);
    cycles += Math.ceil(len / CYCLE_LEN);
    i++;
  }
  const n = diffDays(starts[i], date) - breakDays(p, starts[i], date);
  return { cycle: cycles + Math.floor(n / CYCLE_LEN) + 1, day: (n % CYCLE_LEN) + 1, anchor: starts[i] };
}

/** Calendar date of day `day` (1..49) in the cycle that contains `date`. */
export function dateOfCycleDay(p: Plan, date: string, day: number): string | null {
  const pos = position(p, date);
  if (!pos) return null;
  const n = diffDays(pos.anchor, date) - breakDays(p, pos.anchor, date);
  let left = Math.floor(n / CYCLE_LEN) * CYCLE_LEN + day - 1;
  let d = pos.anchor;
  while (inBreak(p, d)) d = addDays(d, 1);
  while (left > 0) { d = addDays(d, 1); if (!inBreak(p, d)) left--; }
  return d;
}

export const daysList = (a: Activity) => a.days.split(',').filter(Boolean).map(Number);

export function isScheduled(plan: Plan, a: Activity, date: string): boolean {
  if (a.since && date < a.since) return false;
  if (a.repeat === 'once') return a.date === date;
  if (plan.kind === 'general') return daysList(a).includes(weekday(date));
  const pos = position(plan, date);
  if (!pos || pos.day < a.fromDay) return false;
  return daysList(a).includes(((pos.day - 1) % 7) + 1);
}

/** The target shown on a date, after any "from day N" changes. */
export function targetOn(plan: Plan, a: Activity, date: string): string {
  const pos = plan.kind === 'steady' ? position(plan, date) : null;
  if (!pos) return a.target;
  let best = 0;
  let out = a.target;
  for (const line of a.changes.split('\n')) {
    const m = line.match(/^\s*(\d+)\s*:\s*(.+)$/);
    if (m && Number(m[1]) <= pos.day && Number(m[1]) >= best) { best = Number(m[1]); out = m[2].trim(); }
  }
  return out;
}

export const live = <T extends { deleted: number }>(rows: T[]) => rows.filter((r) => !r.deleted);
export const logId = (date: string, activityId: string) => `${date}|${activityId}`;

export interface Item { activity: Activity; plan: Plan; log?: Log }

/** What is on the list for a date: everything scheduled, plus anything already logged. */
export function itemsFor(data: Data, date: string, planId?: string): Item[] {
  const plans = new Map(live(data.plans).map((p) => [p.id, p]));
  const logs = new Map(live(data.logs).filter((l) => l.date === date && l.status).map((l) => [l.activityId, l]));
  const out: Item[] = [];
  for (const a of data.activities) {
    const plan = plans.get(a.planId);
    if (!plan || (planId && plan.id !== planId)) continue;
    const log = logs.get(a.id);
    if (log || (!a.deleted && isScheduled(plan, a, date))) out.push({ activity: a, plan, log });
  }
  return out.sort((x, y) => x.plan.position - y.plan.position || x.activity.position - y.activity.position);
}

export interface Score { done: number; part: number; skip: number; total: number; pct: number | null }

/** Done counts 1, partial counts half. Unlogged counts against you. */
export function score(data: Data, date: string, planId?: string): Score {
  const s = { done: 0, part: 0, skip: 0, total: 0 };
  for (const it of itemsFor(data, date, planId)) {
    s.total++;
    if (it.log?.status) s[it.log.status]++;
  }
  return { ...s, pct: s.total ? Math.round(((s.done + s.part / 2) / s.total) * 100) : null };
}

/** Consecutive days, ending today, with at least one thing done. Empty days don't break it. */
export function streak(data: Data, todayS: string, planId?: string): number {
  const logged = live(data.logs).filter((l) => l.status && (!planId || l.planId === planId));
  if (!logged.length) return 0;
  const good = new Set(logged.filter((l) => l.status !== 'skip').map((l) => l.date));
  const first = logged.map((l) => l.date).sort()[0];
  let n = 0;
  for (let d = todayS; d >= first; d = addDays(d, -1)) {
    if (good.has(d)) n++;
    else if (d !== todayS && score(data, d, planId).total) break;
  }
  return n;
}

/** Best number typed in "actual": "6, 5" -> 6. */
export function bestNumber(text: string): number | null {
  const nums = text.match(/\d+(\.\d+)?/g);
  return nums ? Math.max(...nums.map(Number)) : null;
}

export interface Entry { sets: number | null; amount: number | null; unit: Unit; kg: number | null }

/** What was logged, in the new sets / amount / unit / kg form. Older entries (free text, minutes) are converted on the fly. */
export function entryOf(l: Log | undefined, a?: Activity): Entry {
  const unit = (l?.unit || a?.unit || 'reps') as Unit;
  if (!l) return { sets: null, amount: null, unit, kg: null };
  if (l.amount == null && l.minutes != null) return { sets: l.sets, amount: l.minutes, unit: 'mins', kg: l.kg };
  if (l.amount == null && l.actual) return { sets: l.sets, amount: bestNumber(l.actual), unit, kg: l.kg };
  return { sets: l.sets, amount: l.amount, unit, kg: l.kg };
}

/** Total time in minutes for one log (sets × amount when the unit is time), or null if it is not a time. */
export function minutesOf(e: Entry): number | null {
  if (e.amount == null || e.unit === 'reps') return null;
  const total = (e.sets ?? 1) * e.amount;
  return e.unit === 'mins' ? total : total / 60;
}
