# Application structure

Lumina remains a Vite SPA backed by Supabase. Keep the existing root package and
Cloudflare deployment contract; the authenticated and public route paths do not change.

- `src/main.tsx` is the browser bootstrap. `src/app/` owns routing, route screens,
  and composition; route-specific orchestration remains at this level.
- `src/features/<domain>/` owns API adapters, components, hooks, schemas, and
  domain types. Cross-feature and app callers use each feature's `index.ts`.
  Within a feature, use direct local imports rather than its public barrel.
- `src/components/`, `src/lib/`, `src/config/`, and `src/styles/` are lower-level
  shared UI and infrastructure. They do not import application or feature modules.
  Session/workspace context is shared infrastructure. Configuration is parsed
  before creating the browser Supabase client.
- Supabase remains the backend: `supabase/functions` for Edge Functions,
  `supabase/migrations` for SQL schema and RLS, and `supabase/tests` for database
  verification. Do not manufacture controllers/services or move deployment paths.
- Use kebab-case for non-React TypeScript files and the existing React component
  convention (PascalCase for domain components, kebab-case for primitives).
- Component and pure unit tests are alongside their source modules. Router and
  session integration suites live under `tests/integration`; shared fixtures
  and setup are under `tests/helpers` and `tests/setup.ts`.
- `tests/architecture/import-boundaries.test.ts` checks dependency direction and
  non-component naming across the source tree, including relative imports.
- Every exported domain API adapter validates its arguments with its feature's
  runtime Zod schema before dispatching a Supabase query or RPC. Nested payloads,
  enums, dates, finite integral values and dynamic JSON answers are checked.
  Supabase constraints, row-level security and RPC checks remain authoritative
  for identity, ownership and cross-record rules; opaque IDs are checked for
  presence in the client. Provider responses are not a replacement for these
  request-boundary checks.
