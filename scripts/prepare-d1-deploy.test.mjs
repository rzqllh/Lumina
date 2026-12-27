import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./prepare-d1-deploy.mjs', import.meta.url));
const template = fileURLToPath(new URL('../wrangler.toml', import.meta.url));
const fixture = 'fixture-secret-only-never-a-real-credential';
const developer = 'developer@example.invalid';

function prepare(overrides, verify) {
  const root = mkdtempSync(join(tmpdir(), 'lumina-deploy-test-'));
  try {
    copyFileSync(template, join(root, 'wrangler.toml'));
    const env = {
      LUMINA_D1_DEPLOY_ENABLED: 'true',
      LUMINA_D1_DATABASE_ID: 'a1234567-1234-4234-8234-123456789abc',
      LUMINA_APP_ORIGIN: 'https://lumina.example.invalid',
      LUMINA_GOOGLE_CLIENT_ID: '1234-fixture.apps.googleusercontent.com',
      LUMINA_GOOGLE_CLIENT_SECRET: fixture,
      LUMINA_DEV_ADMIN_EMAIL: developer,
      RUNNER_TEMP: root,
      ...overrides,
    };
    const result = spawnSync(process.execPath, [script], { cwd: root, env, encoding: 'utf8' });
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(fixture));
    assert.ok(!(result.stdout + result.stderr).includes(developer));
    verify(result, join(root, 'wrangler.production.toml'), join(root, 'lumina-worker-secrets.json'));
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('fails closed before producing deployment inputs without explicit authorization or client secret', () => {
  for (const overrides of [{ LUMINA_D1_DEPLOY_ENABLED: 'false' }, { LUMINA_GOOGLE_CLIENT_SECRET: '' }, { LUMINA_GOOGLE_CLIENT_SECRET: '   ' }, { LUMINA_DEV_ADMIN_EMAIL: '' }, { LUMINA_DEV_ADMIN_EMAIL: 'not-an-email' }]) {
    prepare(overrides, (result, config, secretFile) => {
      assert.notEqual(result.status, 0);
      assert.equal(existsSync(config), false);
      assert.equal(existsSync(secretFile), false);
    });
  }
});

test('creates required secret declaration and private ephemeral file without putting secret in config or output', () => {
  prepare({}, (result, config, secretFile) => {
    assert.equal(result.status, 0, result.stderr);
    const rendered = readFileSync(config, 'utf8');
    assert.match(rendered, /\[secrets\]\s*required = \["GOOGLE_CLIENT_SECRET", "DEV_ADMIN_EMAIL"\]/);
    assert.doesNotMatch(rendered, new RegExp(fixture));
    assert.ok(!rendered.includes(developer));
    assert.deepEqual(JSON.parse(readFileSync(secretFile, 'utf8')), { GOOGLE_CLIENT_SECRET: fixture, DEV_ADMIN_EMAIL: developer });
    assert.equal(statSync(secretFile).mode & 0o777, 0o600);
    assert.equal(statSync(config).mode & 0o777, 0o600);
  });
});
