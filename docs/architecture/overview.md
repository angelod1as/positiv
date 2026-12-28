# Architecture overview and code guidelines

Decisions and their reasons: [`decisions/index.md`](decisions/index.md).

## Project Structure

`ls` gives you the tree. These are the parts it does not:

- `app/business/` — domain logic and every database query, split by domain,
  never by actor: `auth`, `profile`, `event`, `application`, `payment`,
  `newsletter`, `email`, `cms`, `feedback`, `settings`, `reporting`. A vendor
  SDK (Asaas, Listmonk, Sanity, nodemailer) is imported only by the domain
  that owns it. Domains may import each other, never in a cycle.
- `app/lib/` — shared infrastructure with no domain knowledge; it never
  imports `app/business/`. The database is reached only through
  `~/lib/supabase/db.server`.
- `app/pages/` — the routes themselves, mirroring the URL structure, API
  routes included (`app/pages/api/`). Route modules stay thin: a loader or
  action parses the request and calls `app/business/`, never imports
  Kysely, `db.server` or the Supabase server client, and never calls
  supabase-js `.from`, `.rpc` or `.auth` — auth flows go through
  `app/business/auth/`. Not to be confused with
  `app/components/pages/`, which holds the components a given page renders.
- Dependencies point one way: `pages → business → lib`. Full rule:
  [the ADR](decisions/20261106-server-side-code-is-organized-by-domain.md).
  `pnpm lint` enforces them: `scripts/check-dependencies.ts` runs the
  `dependency-cruiser` rules in `.dependency-cruiser.mjs` and fails on a cycle
  between business domains, type-only imports and tests included. Tests are
  exempt only from the database, vendor and `pg` rules; components may import
  Sanity for the visual-editing overlay.
- `app/components/` — atomic design (`atoms`, `molecules`, `organisms`), plus
  `ui` for ShadcN and `forms` for the form layer.
- `app/copy/` — every user-visible string; see [Site Copy](../../app/copy/README.md).
- `app/lib/supabase/` — the Kysely client and the generated database types.
  How data is read and written: [Database](../database.md).
- `~/*` resolves to `/app/*`.

## Key Architectural Patterns

1. **Authentication**: Supabase Auth with SSR support. Auth state is managed through React Router's session handling.

2. **Form Handling**: Consistent pattern using React Hook Form + Zod schemas. Forms are organized in `/app/components/forms`: `runtime` is the form runtime every form runs on, `base` holds the shared field components it renders, and `admin` and `custom` hold the forms built on top.

3. **Email System**: templates in `/app/components/email/templates`, sending logic in `/app/business/email/`. Locally, mail goes to Mailpit, bundled with local Supabase — SMTP on port 54325, web UI at <http://127.0.0.1:54324>.

4. **Protected Routes**: admin routes verify authentication and the admin role in their loaders.

## Development Guidelines

1. **Components**: atomic design. New UI extends ShadcN UI where possible.

2. **Server-only code**: the `.server.ts` suffix keeps a module out of the
   client bundle. Any file that imports a server-only module carries it,
   except type-only imports, tests, and route modules registered in
   `app/routes.ts` (plus `app/root.tsx`). `pnpm lint` enforces it, and
   `scripts/server-suffix.test.ts` tests the check.

3. **Environment variables**: Every variable the project reads is declared in `.env.schema`, with its type and whether it is required — read that file, never `.env`, which holds the values. Application code reads them through `ENV` from `varlock/env`, not `process.env`. Every variable resolves at runtime; the handful the browser reads carry `@static` and are inlined into the bundle at build time. Adding `@static` to a server-only variable freezes its build-time value into the artifact and lets the bundler delete any `if (ENV.FLAG)` around it — `scripts/env-schema.test.ts` guards that line. The replacement matches `ENV.X` and not `const { X } = ENV`, so the two forms do not behave alike for a `@static` variable: destructuring keeps the runtime read that dot access gives up. Local development requires Supabase setup.

4. No comments in code unless the method is genuinely complex.

5. **Session replays**: Umami records the public site and the platform, so a
   page that shows what a person answered or wrote about themselves wraps it
   in `ReplayHidden` (`app/components/atoms/replay-hidden`). Form runtime
   controls already are; typed text is masked by the recorder itself. The
   admin and the addresses carrying a token are never recorded
   (`app/lib/analytics/recorder.ts`).

## Supporting Projects

Two supporting projects live in-tree rather than as separate repositories:

- `ops/newsletter/` — Docker Compose stack for the self-hosted Listmonk
  newsletter (deployed via Coolify). Copy `.env.example` to `.env` to run it.
- `.claude/` — shared Claude Code settings and the `worktree-management` skill
