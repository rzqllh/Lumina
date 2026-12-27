# Lumina fresh D1 migration and release gate

## Scope

- Existing Supabase project, SQL migrations, records, accounts and backups
  are left intact. No restoration or destructive action is part of this branch.
- A new empty D1 database uses the schema in `backend/migrations`. Existing
  Web/PWA routes and domain features are retained. Accounts that sign in to the
  fresh system receive a new workspace; historical records are not imported.
- The browser sends explicit operation names and validated argument tuples to
  the Worker. It cannot choose arbitrary SQL, tables or Supabase-style query
  expressions. Membership is obtained from the server-verified session.
- Domain repository queries and RPCs parameterize values, enforce workspace
  ownership, and preserve cross-parent and operational-integrity constraints
  with D1 triggers. Public brief and status routes are separately token-scoped.

## Local validation

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test:run
pnpm test:backend
pnpm build
pnpm d1:migrate:local
pnpm dev:worker
```

The local fixture config uses a dedicated SQLite/D1 persistence directory
under `.wrangler/`. No local command applies remote migrations. Disposable
Node SQLite integration tests exercise actual SQL constraints and Worker
request handlers with test-only identities; a Wrangler migration smoke
exercises D1's local runtime. Private API responses are NetworkOnly and the
retired Supabase service-worker cache is removed during upgrade.

## Production provisioning (not performed by this branch)

1. Create/confirm a fresh dedicated Cloudflare D1 database named `lumina`.
   Do not bind an existing unrelated database or reuse a fixture ID.
2. Establish the verified HTTPS application origin and a Google OAuth Web
   client. Register `<origin>/api/auth/google/callback` as its authorized
   redirect URI. Store the real Google secret directly in the Worker's
   `GOOGLE_CLIENT_SECRET` runtime secret; never put it in source, logs or
   browser builds.
3. Set the release environment variables `LUMINA_D1_DATABASE_ID`,
   `LUMINA_APP_ORIGIN` and `LUMINA_GOOGLE_CLIENT_ID` on GitHub after verifying
   the target and credentials. The workflow's production config renderer
   rejects missing/placeholder values. The Worker requires Google client
   credentials for real sign-in; no test-only authentication can be enabled
   in production.
4. Run the complete candidate CI. Only after owner-authorized provisioning,
   verified Google login and cross-account isolation, enable
   `LUMINA_D1_DEPLOY_ENABLED=true`. The deployment job then applies
   migrations against the verified remote binding followed by Worker deploy.
5. Verify production application origin, real login, session/logout, tenant
   ownership, public link expiry/revocation and functional domain flows.
   Disable release immediately if any test fails.

Do not use `wrangler.local.toml` for deployment. No production data, credentials
or resources have been created by the candidate code itself.
