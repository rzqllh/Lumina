# Application structure

Lumina is a Vite SPA served by Cloudflare Workers Static Assets with a new Worker API and fresh D1 database. The authenticated and public browser route paths do not change; the historical Supabase project is retained separately.

- `src/main.tsx` is the browser bootstrap. `src/app/` owns routing, route screens,
  and composition; route-specific orchestration remains at this level.
- `src/features/<domain>/` owns API adapters, components, hooks, schemas, and
  domain types. Cross-feature and app callers use each feature's `index.ts`.
  Within a feature, use direct local imports rather than its public barrel.
- `src/components/`, `src/lib/`, `src/config/`, and `src/styles/` are lower-level
  shared UI and infrastructure. They do not import application or feature modules.
  Session/workspace context is shared infrastructure. The browser invokes explicit same-origin API operations.
- `backend/src` owns Worker authentication, explicit domain dispatch, repository and RPCs. `backend/migrations` defines the fresh D1 schema. The historical `supabase/` SQL and pgTAP tests remain untouched.
- Use kebab-case for non-React TypeScript files and the existing React component
  convention (PascalCase for domain components, kebab-case for primitives).
- Component and pure unit tests are alongside their source modules. Router and
  session integration suites live under `tests/integration`; shared fixtures
  and setup are under `tests/helpers` and `tests/setup.ts`.
- `tests/architecture/import-boundaries.test.ts` checks dependency direction and
  non-component naming across the source tree, including relative imports.
- Every exported domain API adapter validates its arguments with its feature's
  runtime Zod schema before dispatching an operation; the Worker validates again. Nested payloads,
  enums, dates, finite integral values and dynamic JSON answers are checked.
  Worker session verification, membership-scoped SQL, D1 constraints and RPC checks are authoritative for identity, ownership and cross-record rules. Provider responses are not a replacement for these
  request-boundary checks.
