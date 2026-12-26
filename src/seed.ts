import { Activity, Change, Data, emptyData, Plan, Unit } from './types';

export const STEADY_ID = 'plan-steady';
export const ROUTINE_ID = 'plan-routines';
/** Raise this when the built-in plan changes. Unedited built-in activities are then updated once. */
export const SEED_VERSION = 2;
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Seed = [name: string, section: string, target: string, days: string, extra?: Partial<Activity>];
const kg = (unit: Unit = 'reps'): Partial<Activity> => ({ weighted: 1, unit });
const u = (unit: Unit, more: Partial<Activity> = {}): Partial<Activity> => ({ unit, ...more });
const FROM13 = (changes: string): Partial<Activity> => ({ unit: 'secs', fromDay: 13, changes });

const MORNING = 'Morning block', WORK = 'Workout', HOLDS = 'Holds', CARDIO = 'Cardio', GROWTH = 'Personal growth';

// The 7-day loop: days 1-3 are part A, days 4-6 are part B, day 7 is rest.
//   1 Bodyweight A · 2 Weights A · 3 Holds A · 4 Bodyweight B · 5 Weights B · 6 Holds B · 7 Rest
const STEADY: Seed[] = [
  // Planks and the wall seat take turns, so never on the same day.
  ['Planks', MORNING, '10 min total', '1,3,5', u('mins')],
  ['Wall-lean seat (90°)', MORNING, '5–10 min total', '2,4,6', u('mins')],
  ['Read 5 pages', MORNING, '5 pages or 10 min', '1,2,3,4,5,6,7', u('mins')],

  ['Finger push-ups', WORK, '2 × 10', '1'],
  ['Knuckle push-ups', WORK, '2 × 10', '1'],
  ['Back-hand push-ups', WORK, '2 × 10', '1'],
  ['Pull-ups, lock outside (normal)', WORK, '2 × 10', '1'],
  ['Pull-ups, lock outside, tricep', WORK, '2 × 10', '1'],

  ['Deadlift', WORK, '3 × 10', '2', kg()],
  ['Shoulder press', WORK, '3 × 10', '2', kg()],
  ['Biceps curls', WORK, '3 × 10', '2', kg()],

  ['Wall hold', HOLDS, '2 × 20 s+', '3', u('secs')],
  ['Straight-arm bar hang', HOLDS, '2 × max', '3', u('secs')],
  ['Hollow body hold', HOLDS, '3 × 15 s, knees bent', '3', FROM13('20: 3 × 20 s, one leg extended\n27: 3 × 30 s, both legs extended')],
  ['Horse stance', HOLDS, '3 × 20 s, quarter depth', '3', FROM13('20: 3 × 30 s, half depth\n27: 3 × 60 s, thighs parallel')],
  ['Sit-ups', WORK, '3 × 15', '3,6'],

  ['Jump push-ups', WORK, '2 × 10', '4'],
  ['Wide push-ups (each arm)', WORK, '2 × 10', '4'],
  ['Wide knuckle push-ups', WORK, '2 × 10', '4'],
  ['Pull-ups, lock inside', WORK, '2 × 10', '4'],
  ['Pull-ups, lock inside, tricep', WORK, '2 × 10', '4'],

  ['Squats', WORK, '3 × 10', '5', kg()],
  ['Back pull (bent-over row)', WORK, '3 × 10', '5', kg()],
  ['Tricep overhead drop', WORK, '3 × 10', '5', kg()],

  ['Bottom push-up hold', HOLDS, '3 × 15 s, hands on a chair', '6', FROM13('20: 3 × 20 s, on the floor\n27: 3 × 30 s, one inch off the floor')],
  ['Bear crawl hold', HOLDS, '3 × 15 s', '6', FROM13('20: 3 × 30 s\n27: 3 × 60 s')],
  ['Iron bridge', HOLDS, '3 × 20 s, hip bridge', '6', FROM13('20: 3 × 30 s, hip bridge\n27: 3 × 30–45 s, aim for full arch')],
  ['Pull-up position holds (top, middle)', HOLDS, '3 × 10 s', '6', u('secs')],

  ['Jump rope', CARDIO, '200 reps', '1,4', u('reps')],
  ['Personal growth', GROWTH, '45 min', '1,2,3,4,5,6,7', u('mins')],

  // Kept so nothing is lost. Not scheduled; give them days in Plans to bring them back.
  ['Heavy calf hold', HOLDS, '2 × 20 s', '', u('secs')],
  ['Doorway push, then pull', HOLDS, '2 × 20 s each', '', u('secs')],
];

const ROUTINES: Seed[] = [
  ['Iron clothes', 'Chores', 'For tomorrow', '1,2,3,4,5,6'],
  ['Brush shoes', 'Chores', '', '1,2,3,4,5,6'],
  ['In bed by 23:00', 'Evening', '', '1,2,3,4,5,6,7', u('mins')],
];

export function newActivity(planId: string, position: number, patch: Partial<Activity>): Activity {
  return {
    id: `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, planId, name: '', section: 'Tasks', target: '', changes: '',
    repeat: 'days', days: '1,2,3,4,5,6,7', fromDay: 1, date: '', since: '', weighted: 0, unit: 'reps', position, updatedAt: Date.now(), deleted: 0, ...patch,
  };
}

const plan = (id: string, name: string, kind: Plan['kind'], position: number, patch: Partial<Plan> = {}): Plan =>
  ({ id, name, kind, starts: '', breakFrom: '', breakTo: '', position, updatedAt: 0, deleted: 0, ...patch });

/** updatedAt = 0 so seeded rows never overwrite anything you have edited on another device. */
export function seedData(): Data {
  const data = emptyData();
  data.plans = [
    plan(STEADY_ID, 'STEADY', 'steady', 0, { starts: '2026-12-01', breakFrom: '2026-12-27', breakTo: '2027-01-02' }),
    plan(ROUTINE_ID, 'Daily routines', 'general', 1),
  ];
  const add = (planId: string, since: string) => ([name, section, target, days, extra]: Seed, i: number) =>
    newActivity(planId, i, { id: `${planId}:${slug(name)}`, name, section, target, days, since, updatedAt: 0, ...extra });
  data.activities = [...STEADY.map(add(STEADY_ID, '')), ...ROUTINES.map(add(ROUTINE_ID, '2026-12-01'))];
  return data;
}

/**
 * Brings a database made by an older version up to the current built-in plan.
 * Only activities you never edited (updatedAt 0) are touched; your edits, logs, start date and rest week stay.
 */
export function migrateSeed(current: Data): Change[] {
  const fresh = seedData().activities.filter((a) => a.planId === STEADY_ID);
  const have = new Map(current.activities.map((a) => [a.id, a]));
  const now = Date.now();
  const out: Change[] = [];
  for (const a of fresh) {
    const old = have.get(a.id);
    if (!old || old.updatedAt === 0) out.push({ table: 'activities', row: { ...a, updatedAt: now } });
  }
  const keep = new Set(fresh.map((a) => a.id));
  for (const old of current.activities) {
    if (old.planId === STEADY_ID && old.updatedAt === 0 && !old.deleted && !keep.has(old.id)) out.push({ table: 'activities', row: { ...old, deleted: 1, updatedAt: now } });
  }
  return out;
}
