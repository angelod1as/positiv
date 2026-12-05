# Database: access, schema changes and migrations

## Data Access

Every read and write of data goes through Kysely, via
`~/lib/supabase/db.server`. supabase-js is only for what is Supabase's own:
authentication (`.auth.*`) and the `get_profile_with_roles` RPC. Kysely
connects as `postgres`, which bypasses RLS, so the check that a person may
act on a row lives in the query — and an integration test proves the
refusal without the service_role. Types are auto-generated from the
Supabase schema.

## Schema Changes

Local Supabase only — never `supabase db push`. After a
schema change run `supabase db reset`, then `pnpm db:types --local`.

## Migration Rules

**CRITICAL**: These rules must be followed to avoid breaking production databases.

### Never Modify Already-Applied Migrations

1. **NEVER** change a migration file after it has been applied to ANY database (local, staging, or production)
2. **NEVER** rename migration files that have already been applied
3. If you need to fix something in an already-applied migration:
   - Create a NEW migration that rolls back the problematic changes
   - Create another NEW migration that applies the correct changes
4. The one exception: a migration that can no longer replay on a fresh database
   because the platform dropped something it uses (pgjwt on Postgres 17). Remove
   only the failing statement, add a new migration that brings every database to
   the same state, and get explicit approval.
   [The ADR](architecture/decisions/20261116-an-applied-migration-is-edited-only-when-it-cannot-replay.md).

### Before Pushing Migration Changes

1. **ALWAYS** test migrations locally with `supabase db reset`
2. **ALWAYS** ensure migrations run successfully from a clean state
3. If syncing with staging/production:
   - Use `supabase db pull` to get the current state
   - Create NEW migrations for any additional changes needed
   - Never modify the pulled migrations

### Production Ships Tests → Migration → App → Smoke

`production.yml` is the only path to production: unit tests, then `db push`,
then the Coolify deploy through its API, then a smoke test of that deployment.
Coolify's auto-deploy is off. The migration goes live while the previous app is
still serving, so it must work with that app (expand/contract). Why:
[the ADR](architecture/decisions/20261106-production-ships-tests-migration-app-smoke.md).

### After Any DDL Change, Run the Advisors

`get_advisors` with type `security` and type `performance`, through the
production Supabase MCP. A DDL change is exactly when a missing RLS policy or a
fresh grant appears, and the advisors are the only thing that notices. POS-539
started as a clean-looking set of migrations over a production database that
`anon` could escalate to admin on.

Grants need reading twice. `REVOKE ... FROM anon, authenticated` does **not**
remove the EXECUTE grant Postgres hands to `PUBLIC` on every new function — a
function can look locked down in a migration and still be callable over
PostgREST with the anon key. Verify with `has_function_privilege`, not by eye:

```sql
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed_can_execute
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.prosecdef
 ORDER BY p.proname;
```

`app/test/rls-security.integration.test.ts` asserts this for every function and
every table, so a new grant that nobody meant to give fails the suite.

### New Objects in `public` Get No Grants

Since `20260923120000_revoke_public_default_privileges.sql` — and on every
Supabase project from October 30, 2026 — a new table, sequence or function in
`public` is reachable by `anon`, `authenticated` and `service_role` only if the
migration that creates it says so. Kysely connects as `postgres`, the owner, so
code that goes only through Kysely needs nothing. Anything reached through
supabase-js does:

- A table read with `.from()` — including by the e2e helpers, which use
  `service_role` — gets `GRANT`s, `ENABLE ROW LEVEL SECURITY` and its policies
  in the same migration. A grant without a policy returns no rows; a policy
  without a grant fails with `42501`.
- A function called with `.rpc()` gets `GRANT EXECUTE`. So does a function
  called inside an RLS policy, a column `DEFAULT` or a `CHECK` — they run as the
  querying role (`get_admin_user_ids` is the precedent). Trigger functions need
  no grant.
- A `serial` or `nextval()` default needs `GRANT USAGE ON SEQUENCE`; an
  `IDENTITY` column does not.
- `CREATE OR REPLACE` keeps a function's or view's grants; `DROP` and `CREATE`
  loses them.
- `authenticated` reads `profiles` and `event_participants` column by column
  (WEB-48), so the organisation's notes stay out of a participant's reach. A
  new column there gets `GRANT SELECT (column) TO authenticated` in its
  migration, unless it is admin-only; the "Admin-only columns read through the
  API" test fails until it does.

The "Default privileges on new objects in public" test in
`app/test/rls-security.integration.test.ts` fails if the defaults come back.

### Migration Best Practices

- Make creation idempotent: `CREATE EXTENSION IF NOT EXISTS`, `DROP ... IF
  EXISTS`, and a `DO $$ ... EXCEPTION WHEN duplicate_object THEN null; END $$`
  block around `CREATE TYPE`.

- Nested SQL needs its own delimiter — `$$` inside `$$` does not parse, so a
  job body gets `$job$`:

  ```sql
  PERFORM cron.schedule('job-name', '*/5 * * * *', $job$
    SELECT some_function();
  $job$);
  ```
