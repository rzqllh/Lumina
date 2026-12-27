import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { z } from 'zod';
// Never run a deployment from a placeholder or without explicit owner approval.
const { LUMINA_D1_DEPLOY_ENABLED, LUMINA_D1_DATABASE_ID, LUMINA_APP_ORIGIN, LUMINA_GOOGLE_CLIENT_ID, LUMINA_GOOGLE_CLIENT_SECRET, LUMINA_DEV_ADMIN_EMAIL, RUNNER_TEMP } = process.env;
if (LUMINA_D1_DEPLOY_ENABLED !== 'true') throw Error('D1 deployment has not been enabled');
if (!LUMINA_D1_DATABASE_ID || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(LUMINA_D1_DATABASE_ID) || LUMINA_D1_DATABASE_ID.startsWith('00000000')) {
  throw Error('A real D1 database ID is required');
}
let origin;
try { origin = new URL(LUMINA_APP_ORIGIN); } catch { throw Error('A valid HTTPS application origin is required'); }
if (origin.protocol !== 'https:' || origin.origin !== LUMINA_APP_ORIGIN || origin.username || origin.password) throw Error('A valid HTTPS application origin is required');
if (!LUMINA_GOOGLE_CLIENT_ID || !/^[0-9A-Za-z.-]+\.apps\.googleusercontent\.com$/.test(LUMINA_GOOGLE_CLIENT_ID)) throw Error('A real Google OAuth client ID is required');
if (!LUMINA_GOOGLE_CLIENT_SECRET || /\s/.test(LUMINA_GOOGLE_CLIENT_SECRET)) throw Error('Google OAuth runtime secret is required');
const developer = z.string().trim().toLowerCase().max(320).pipe(z.email()).safeParse(LUMINA_DEV_ADMIN_EMAIL);
if (!developer.success) throw Error('Developer admission email is required');
if (!RUNNER_TEMP || !isAbsolute(RUNNER_TEMP)) throw Error('Secure runner temporary directory is required');
const template = readFileSync('wrangler.toml', 'utf8');
const config = template.replace('__LUMINA_APP_ORIGIN__', LUMINA_APP_ORIGIN)
  .replace('__LUMINA_GOOGLE_CLIENT_ID__', LUMINA_GOOGLE_CLIENT_ID)
  .replace('__LUMINA_D1_DATABASE_ID__', LUMINA_D1_DATABASE_ID);
if (/__LUMINA_/.test(config)) throw Error('Deployment configuration remains incomplete');
const secretPath = join(RUNNER_TEMP, 'lumina-worker-secrets.json');
let createdConfig = false;
try {
  writeFileSync('wrangler.production.toml', config, { mode: 0o600, flag: 'wx' });
  createdConfig = true;
  writeFileSync(secretPath, JSON.stringify({ GOOGLE_CLIENT_SECRET: LUMINA_GOOGLE_CLIENT_SECRET, DEV_ADMIN_EMAIL: developer.data }), { mode: 0o600, flag: 'wx' });
} catch {
  if (createdConfig) rmSync('wrangler.production.toml', { force: true });
  throw Error('Unable to prepare private deployment configuration');
}
