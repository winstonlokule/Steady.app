import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJson } from '../src/backup';
import { dateOfCycleDay, entryOf, itemsFor, minutesOf, position, score, targetOn } from '../src/rules';
import { migrateSeed, seedData, STEADY_ID } from '../src/seed';
import { emptyData } from '../src/types';

const data = seedData();
const p = data.plans[0];
assert.deepEqual(position(p, '2026-12-01'), { cycle: 1, day: 1, anchor: '2026-12-01' });
assert.equal(position(p, '2026-11-30'), null);
assert.equal(position(p, '2026-12-28'), null);                       // rest week
assert.equal(position(p, '2027-01-03')!.day, 27);                    // resumes where it stopped
const end = dateOfCycleDay(p, '2026-12-18', 49)!;
assert.equal(end, '2027-01-25');
assert.deepEqual(position(p, '2027-01-26'), { cycle: 2, day: 1, anchor: '2026-12-01' });
const restarted = { ...p, starts: '2026-12-01,2027-02-02' };
assert.deepEqual(position(restarted, '2027-02-02'), { cycle: 3, day: 1, anchor: '2027-02-02' });
assert.equal(position(restarted, '2026-12-18')!.day, 18);            // history keeps its numbers

const hollow = data.activities.find((a) => a.name === 'Hollow body hold')!;
const names = (d: string) => itemsFor(data, d, STEADY_ID).map((i) => i.activity.name);
assert.ok(!names('2026-12-03').includes('Hollow body hold'));        // day 3, before day 13
assert.ok(names('2026-12-17').includes('Hollow body hold'));         // day 17
assert.match(targetOn(p, hollow, '2027-01-07'), /30 s/);             // day 31
assert.ok(names('2026-12-01').includes('Finger push-ups'));

const backup = readFileSync(process.argv[2], 'utf8');
const changes = importJson(backup, data);
const logs = changes.filter((c) => c.table === 'logs');
assert.equal(logs.length, 7);                                        // 5 exercises + iron + shoes
for (const c of changes) {
  const rows = data[c.table] as any[];
  const i = rows.findIndex((r) => r.id === c.row.id);
  if (i >= 0) rows[i] = c.row; else rows.push(c.row);
}
assert.equal(score(data, '2026-12-01', STEADY_ID).done, 5);
assert.equal(importJson(backup, data).filter((c) => c.table === 'logs').length, 0); // importing twice adds nothing
assert.throws(() => importJson('{"app":"x"}', emptyData()));

// ---- the split plan: days 1-3 part A, days 4-6 part B, day 7 rest ----
const on = (loopDay: number) => names(`2026-12-${String(loopDay).padStart(2, '0')}`).filter((n) => !['Read 5 pages', 'Personal growth'].includes(n));
assert.deepEqual(on(1).slice(0, 2), ['Planks', 'Finger push-ups']);
assert.ok(on(1).includes('Jump rope') && on(4).includes('Jump rope'));     // twice a week
assert.equal([1, 2, 3, 4, 5, 6, 7].filter((d) => on(d).includes('Jump rope')).length, 2);
for (const d of [1, 2, 3, 4, 5, 6, 7]) assert.ok(!(on(d).includes('Planks') && on(d).includes('Wall-lean seat (90°)')), 'planks and wall seat together on day ' + d);
assert.ok(on(1).includes('Planks') && on(2).includes('Wall-lean seat (90°)') && !on(2).includes('Planks'));
assert.deepEqual(on(7), []);                                              // rest day: nothing physical
assert.ok(on(2).includes('Deadlift') && !on(2).includes('Squats') && on(5).includes('Squats') && !on(5).includes('Deadlift'));
assert.ok(on(1).includes('Finger push-ups') && !on(4).includes('Finger push-ups') && on(4).includes('Jump push-ups'));
const all = new Set<string>();
for (let d = 1; d <= 7; d++) on(d).forEach((n) => all.add(n));
for (const n of ['Wall hold', 'Straight-arm bar hang', 'Pull-up position holds (top, middle)']) assert.ok(all.has(n), n);
// the five later holds join from day 13 and are split across days 3 and 6
const late = (d: string) => names(d);
assert.ok(!late('2026-12-06').includes('Iron bridge') && late('2026-12-13').includes('Iron bridge')); // day 6 of week 1 vs day 13
assert.ok(!all.has('Heavy calf hold'));                                   // kept, but not scheduled
// no day is heavier than 9 physical items before the later holds begin
for (let d = 1; d <= 7; d++) assert.ok(on(d).length <= 9, `day ${d} has ${on(d).length}`);

// ---- units ----
const act = data.activities.find((a) => a.name === 'Planks')!;
assert.equal(entryOf(undefined, act).unit, 'mins');
const legacy = { id: 'x', date: '2026-12-01', activityId: act.id, planId: STEADY_ID, name: 'Planks', status: 'done' as const, actual: '8', kg: null, minutes: 10, sets: null, amount: null, unit: '' as const, updatedAt: 1, deleted: 0 };
assert.deepEqual(entryOf(legacy, act), { sets: null, amount: 10, unit: 'mins', kg: null });
assert.equal(entryOf({ ...legacy, minutes: null }, act).amount, 8);       // free text becomes a number
assert.equal(minutesOf({ sets: 3, amount: 30, unit: 'secs', kg: null }), 1.5);
assert.equal(minutesOf({ sets: null, amount: 20, unit: 'reps', kg: null }), null);

// ---- an older database is brought up to date, without touching edits ----
const old = seedData();
old.activities.find((a) => a.name === 'Finger push-ups')!.days = '1,4';   // old schedule, unedited
old.activities.find((a) => a.name === 'Squats')!.days = '2,5';
old.activities.find((a) => a.name === 'Squats')!.updatedAt = 99;          // edited by the user
const gone = old.activities.find((a) => a.name === 'Planks')!;
const migrated = migrateSeed(old);
const fin = migrated.find((c) => c.table === 'activities' && (c.row as any).name === 'Finger push-ups')!.row as any;
assert.equal(fin.days, '1');
assert.ok(!migrated.some((c) => (c.row as any).name === 'Squats'));        // edited: left alone
assert.ok(migrated.some((c) => (c.row as any).name === 'Jump rope'));
assert.ok(gone);
console.log('rules: all checks passed');
