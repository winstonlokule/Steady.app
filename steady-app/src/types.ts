export type PlanKind = 'steady' | 'general';
export type Unit = 'reps' | 'secs' | 'mins';
export const UNITS: Unit[] = ['reps', 'secs', 'mins'];
export type Status = 'done' | 'part' | 'skip';

/** Every row carries updatedAt + deleted so sync can merge "newest wins" without losing deletes. */
export interface Row { id: string; updatedAt: number; deleted: number }

export interface Plan extends Row {
  name: string;
  kind: PlanKind;
  starts: string;     // STEADY only: comma-separated cycle start dates, YYYY-MM-DD
  breakFrom: string;  // STEADY only: rest week (cycle day numbers pause)
  breakTo: string;
  position: number;
}

export interface Activity extends Row {
  planId: string;
  name: string;
  section: string;
  target: string;
  changes: string;    // STEADY only: "day: target" per line, e.g. "20: 3 x 30 s"
  repeat: 'days' | 'once';
  days: string;       // "1,4". STEADY: days of the 7-day loop. General: 1=Mon .. 7=Sun
  fromDay: number;    // STEADY only: first day of the 49 on which it appears
  date: string;       // repeat = once
  since: string;      // not counted before this date ('' = always)
  weighted: number;
  unit: Unit;         // what the amount is counted in unless a log says otherwise
  position: number;
}

export interface Log extends Row {
  date: string; activityId: string; planId: string; name: string;
  status: Status | ''; kg: number | null;
  sets: number | null; amount: number | null; unit: Unit | '';   // '' = the activity's own unit
  actual: string; minutes: number | null;                       // older entries, still read
}
export interface Weight extends Row { date: string; kg: number }
export interface Day extends Row { date: string; energy: number; notes: string }

export interface Data {
  plans: Plan[]; activities: Activity[]; logs: Log[]; weights: Weight[]; days: Day[];
}
export type Table = keyof Data;
export type Change = { [T in Table]: { table: T; row: Data[T][number] } }[Table];

export const emptyData = (): Data => ({ plans: [], activities: [], logs: [], weights: [], days: [] });

/** Fills in fields that older backups and older databases do not have. */
export function withDefaults<R extends { id: string }>(table: Table, row: R): R {
  if (table === 'logs') return { sets: null, amount: null, unit: '', actual: '', minutes: null, kg: null, ...row };
  if (table === 'activities') return { unit: 'reps', changes: '', ...row };
  return row;
}
