// Sync through a private GitHub Gist: pull, merge (newest edit wins), push only if something is newer here.
// Uses its own file name so it never touches the older web app's sync file.
import { exportJson, newer, readBackup } from './backup';
import { Change, Data } from './types';

const FILE = 'steady-app-sync.json';

async function gh(token: string, method: string, path: string, body?: unknown): Promise<any> {
  let r: Response;
  try {
    r = await fetch('https://api.github.com' + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error('Could not reach GitHub. Check the internet connection.'); }
  if (r.status === 401) throw new Error('GitHub did not accept the token. Check it is copied in full and has not expired.');
  if (r.status === 403 || r.status === 404) throw new Error('GitHub refused. The token needs the "gist" permission.');
  if (!r.ok) throw new Error(`GitHub replied with error ${r.status}.`);
  return r.json();
}

export interface SyncResult { changes: Change[]; pushed: number; gistId: string }

/** `changes` are the rows to apply here. Anything newer here is pushed before this returns. */
export async function syncGist(token: string, local: Data, cachedId: string): Promise<SyncResult> {
  let id = cachedId;
  if (!id) id = (await gh(token, 'GET', '/gists?per_page=100')).find((g: any) => g.files?.[FILE])?.id ?? '';
  let remote: Data | null = null;
  if (id) {
    const f = (await gh(token, 'GET', `/gists/${id}`)).files?.[FILE];
    if (f) remote = readBackup(f.truncated ? await (await fetch(f.raw_url)).text() : f.content);
    else id = '';
  }
  const changes = remote ? newer(local, remote) : [];
  const merged = { ...local } as Data;
  for (const c of changes) merged[c.table] = [...(merged[c.table] as any[]).filter((r) => r.id !== c.row.id), c.row] as any;
  const pushed = remote ? newer(remote, merged).length : 1;
  if (pushed) {
    const files = { [FILE]: { content: exportJson(merged) } };
    if (id) await gh(token, 'PATCH', `/gists/${id}`, { files });
    else id = (await gh(token, 'POST', '/gists', { description: 'STEADY app sync', public: false, files })).id;
  }
  return { changes, pushed: remote ? pushed : 0, gistId: id };
}
