import { spawn } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import assert from 'node:assert/strict';

const origin = 'http://127.0.0.1:8787';
const worker = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--local', '--config', 'wrangler.local.toml', '--persist-to', '.wrangler/state', '--ip', '127.0.0.1', '--port', '8787'], { stdio: 'inherit', detached: true });
try {
  let healthy = false;
  for (let attempt = 0; attempt < 60 && worker.exitCode === null; attempt++) {
    try {
      const response = await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(2000), headers: { origin } });
      if (response.ok && (await response.json()).data?.status === 'ok') { healthy = true; break; }
    } catch { /* Wait for Wrangler to start. */ }
    await setTimeout(1000);
  }
  assert.ok(healthy, 'Worker/D1 health failed');
  const session = await fetch(`${origin}/api/auth/session`, { headers: { origin } });
  assert.equal(session.status, 200);
  assert.equal((await session.json()).data, null);
  const denied = await fetch(`${origin}/api/domain/fetchClients`, { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ args: ['00000000-0000-4000-8000-000000000001'] }) });
  assert.equal(denied.status, 401);
  const app = await fetch(`${origin}/`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get('content-type') ?? '', /text\/html/);
  console.log('Local Worker health, D1, anonymous session, auth guard and SPA assets passed');
} finally {
  if (worker.pid && worker.exitCode === null) {
    try { process.kill(-worker.pid, 'SIGTERM'); } catch { worker.kill('SIGTERM'); }
  }
}
