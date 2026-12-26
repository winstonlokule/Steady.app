// Two devices sync through a fake GitHub Gist API.
import assert from 'node:assert/strict';
import { syncGist } from '../src/sync';
import { seedData } from '../src/seed';
import { Change, Data } from '../src/types';

let gist: { id: string; files: Record<string, { content: string }> } | null = null;
let status = 200, calls: string[] = [];
(globalThis as any).fetch = async (url: string, init: any = {}) => {
  const path = url.replace('https://api.github.com', '');
  const method = init.method ?? 'GET';
  calls.push(`${method} ${path}`);
  const reply = (body: unknown, st = status) => ({ ok: st < 300, status: st, json: async () => body });
  if (status !== 200) return reply({}, status);
  if (method === 'GET' && path.startsWith('/gists?')) return reply(gist ? [{ id: gist.id, files: gist.files }] : []);
  if (method === 'POST') { gist = { id: 'g1', files: JSON.parse(init.body).files }; return reply({ id: 'g1' }); }
  if (method === 'PATCH') { gist!.files = JSON.parse(init.body).files; return reply({ id: 'g1' }); }
  return reply(gist);
};

const apply = (d: Data, cs: Change[]) => { for (const c of cs) (d as any)[c.table] = [...(d[c.table] as any[]).filter((r) => r.id !== c.row.id), c.row]; };
const log = (id: string, at: number, extra = {}) => ({ id, date: id.slice(0, 10), activityId: 'plan-steady:planks', planId: 'plan-steady', name: 'Planks', status: 'done' as const, actual: '10', kg: null, updatedAt: at, deleted: 0, ...extra });

(async () => {
  const A = seedData(), B = seedData();
  A.logs.push(log('2026-12-18|x', 100));
  let r = await syncGist('t', A, '');
  assert.equal(r.gistId, 'g1'); assert.equal(r.pushed, 0);            // first device creates the gist
  r = await syncGist('t', B, '');
  assert.equal(r.changes.length, 1); apply(B, r.changes);              // second device receives the log
  assert.equal(B.logs[0].id, '2026-12-18|x'); assert.equal(r.pushed, 0);
  calls = [];
  r = await syncGist('t', B, 'g1');
  assert.equal(r.changes.length + r.pushed, 0);                        // nothing new: no write at all
  assert.ok(!calls.some((c) => c.startsWith('PATCH')));
  B.logs[0] = log('2026-12-18|x', 200, { actual: '25' });              // edit on B
  B.weights.push({ id: '2026-12-18', date: '2026-12-18', kg: 70, updatedAt: 210, deleted: 0 });
  r = await syncGist('t', B, 'g1'); assert.equal(r.pushed, 2);
  r = await syncGist('t', A, 'g1'); apply(A, r.changes);
  assert.equal(A.logs[0].actual, '25'); assert.equal(A.weights[0].kg, 70);
  A.logs[0] = log('2026-12-18|x', 150, { actual: 'old' });             // older edit must not win
  r = await syncGist('t', A, 'g1'); apply(A, r.changes);
  assert.equal(A.logs[0].actual, '25');
  B.weights[0] = { ...B.weights[0], deleted: 1, updatedAt: 300 };     // delete travels
  await syncGist('t', B, 'g1'); r = await syncGist('t', A, 'g1'); apply(A, r.changes);
  assert.equal(A.weights[0].deleted, 1);
  status = 401; await assert.rejects(syncGist('bad', A, 'g1'), /did not accept the token/);
  status = 403; await assert.rejects(syncGist('bad', A, 'g1'), /gist/);
  console.log('sync: all checks passed');
})();
