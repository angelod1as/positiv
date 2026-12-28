# Positiv: where am I, and where do I read about my task

Software of Positiv, an 18+ event company: a Public Site that Editors shape
through Sanity and a Platform where people apply to events, pay and attend.
React Router 7 with SSR, Supabase, Kysely. Vocabulary: [CONTEXT.md](CONTEXT.md).
This repository is public.

## Language

Tasks are often written in Portuguese. Everything you produce is in English —
branch names, commit messages, comments, PR descriptions. Two exceptions, both
in Brazilian Portuguese: user- or admin-facing copy in the UI (the news dialog,
for example), and Jira tickets and comments, because Julia follows the work
there. Tickets migrated from Linear stay as they were written.

## Non-Negotiable Rules

1. **NEVER `@ts-ignore`** — fix the type error properly
2. **NEVER skip tests**
3. **NEVER bypass pre-push hooks**
4. **NEVER** write off a failing test as "unrelated, let's not fix it"
5. **NEVER use barrel exports** (`index.ts` files that only re-export)
6. **NEVER reach the database outside `pnpm test:e2e` / `pnpm test:integration`**
   — both take a cross-worktree lock; running `playwright test` or `vitest
   --config vitest.integration.config.ts` directly lets two suites corrupt each
   other's data
7. Use the Context7 MCP for library/API documentation without being asked
8. To reset the database: `supabase db reset` — no `--local` flag
9. **TDD is non-negotiable** — see
   [TDD Workflow](docs/testing-guidelines.md#tdd-workflow)
10. **NEVER edit an applied migration or run `supabase db push`** — see
    [Database](docs/database.md#migration-rules)

Plan approval is a gate: no implementation without an explicit yes. Never put a
credential inline on a command line.

A PR merges only with tests and lint 100% green. If a test fails, fix it.

## Routing

| For | Read |
|---|---|
| Any task: commands, plan, done, commits, PR, Jira | [docs/workflow.md](docs/workflow.md) |
| Worktrees and repository layout | [worktree-management skill](.claude/skills/worktree-management/SKILL.md) |
| Where code goes, patterns, env vars, `.server` files | [docs/architecture/overview.md](docs/architecture/overview.md) |
| Data access, schema changes, migrations, grants | [docs/database.md](docs/database.md) |
| Writing unit or integration tests | [docs/testing-guidelines.md](docs/testing-guidelines.md) |
| E2E tests and running any database suite | [e2e/README.md](e2e/README.md) |
| Any user-visible text | [app/copy/README.md](app/copy/README.md) |
| Any screen or component of the new design | [docs/design-system.md](docs/design-system.md) |
| Sanity, the Studio, Public Site content | [studio/README.md](studio/README.md) |
| Announcing a change to users (most PRs do not) | [news-dialog skill](.claude/skills/news-dialog/SKILL.md) |
| Shared settings, MCP servers, secrets | [docs/agent-tooling.md](docs/agent-tooling.md) |
| CI and production deploy | [docs/ci-workflow.md](docs/ci-workflow.md) |
| Payments, roles and permissions, other docs | [docs/README.md](docs/README.md) |
