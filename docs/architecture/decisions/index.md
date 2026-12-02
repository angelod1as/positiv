# Architecture Decision Records

This directory contains the Architecture Decision Records (ADRs) for the Positiv project.

## What is an ADR?

An Architecture Decision Record (ADR) captures a single architectural decision, including the context, the decision made, and its consequences.

ADRs are immutable once accepted - only their status can change (deprecated or superseded). This ensures the full history of decisions is preserved.

## Current ADRs

### Process & Tooling

| Date | Title | Status |
|------|-------|--------|
| [2025-01-22](./20250122-git-worktree-workflow.md) | Git Worktree Workflow | Accepted |
| [2025-06-30](./20250630-use-log4brains-to-manage-the-adrs.md) | Use Log4brains | Accepted |
| [2025-06-30](./20250630-use-markdown-architectural-decision-records.md) | Use Markdown ADRs | Accepted |
| [2026-10-30](./20261030-track-engineering-work-in-jira.md) | Track engineering work in Jira | Accepted, on trial until 2026-11-27 |
| [2026-11-06](./20261106-production-ships-tests-migration-app-smoke.md) | Production ships in one order: tests, migration, app, smoke | Accepted |

### Core Architecture

| Date | Title | Status |
|------|-------|--------|
| [2025-01-22](./20250122-use-supabase-as-backend-infrastructure.md) | Use Supabase as Backend Infrastructure | Accepted |
| [2025-01-23](./20250123-use-react-router-7-with-ssr.md) | Use React Router 7 with SSR | Accepted |
| [2025-01-24](./20250124-use-rls-for-authorization.md) | Use Row-Level Security for Authorization | Accepted |
| [2025-01-25](./20250125-use-kysely-as-sql-query-builder.md) | Use Kysely as SQL Query Builder | Accepted |
| [2025-01-26](./20250126-use-server-only-file-suffixes.md) | Use Server-Only File Suffixes (.server.ts) | Accepted, amended 2026-11-06 |
| [2026-10-21](./20261021-authorization-asks-for-permissions-never-roles.md) | Authorization asks for permissions, never roles | Accepted |
| [2026-11-24](./20261124-the-admin-area-is-a-door-plus-sensitive-permissions.md) | The admin area is a door plus permissions for its sensitive parts | Accepted |
| [2026-11-04](./20261104-kysely-helper-types-wrap-kysely-tables.md) | Kysely helper types wrap Kysely tables | Accepted |
| [2026-11-06](./20261106-server-side-code-is-organized-by-domain.md) | Server-side code is organized by domain | Accepted |

### Frontend & UI

| Date | Title | Status |
|------|-------|--------|
| [2025-01-27](./20250127-use-tailwind-css-v4.md) | Use Tailwind CSS v4 | Accepted |
| [2025-01-28](./20250128-use-atomic-design-for-components.md) | Use Atomic Design for Components | Accepted |
| [2026-10-08](./20261008-the-dual-price-is-shown-stacked-pix-first.md) | The dual price is shown stacked, Pix first | Accepted |

### Patterns & Libraries

| Date | Title | Status |
|------|-------|--------|
| [2025-01-29](./20250129-use-react-hook-form-and-remix-forms-with-zod.md) | Use React Hook Form + Remix Forms with Zod | Superseded |
| [2025-01-30](./20250130-use-composable-functions-for-error-handling.md) | Use Composable Functions for Error Handling | Accepted |
| [2025-02-02](./20250202-use-ag-grid-for-admin-tables.md) | Use AG Grid for Admin Tables | Accepted |

### Infrastructure & Services

| Date | Title | Status |
|------|-------|--------|
| [2025-01-31](./20250131-use-nodemailer-with-aws-ses.md) | Use Nodemailer with AWS SES | Accepted |
| [2025-02-01](./20250201-use-listmonk-for-newsletters.md) | Use Listmonk for Newsletters | Accepted |
| [2025-02-03](./20250203-use-cloudflare-turnstile.md) | Use Cloudflare Turnstile for CAPTCHA | Accepted |
| [2026-10-03](./20261003-client-ip-comes-from-traefik.md) | Client IP comes from Traefik | Accepted |
| [2026-10-27](./20261027-analytics-events-are-typed-anonymous-and-sent-from-the-browser.md) | Analytics events are typed, anonymous and sent from the browser | Accepted |

### Payments

| Date | Title | Status |
|------|-------|--------|
| [2026-09-01](./20260901-a-payment-can-be-zero.md) | A payment can be zero | Accepted |
| [2026-09-29](./20260929-prices-are-flat-and-asaas-owns-the-money.md) | Prices are flat and Asaas owns the money | Accepted |
| [2026-09-30](./20260930-payments-go-through-a-provider-connector.md) | Payments go through a provider connector | Accepted |

### Public Site

| Date | Title | Status |
|------|-------|--------|
| [2026-09-24](./20260924-host-the-sanity-studio-as-its-own-workspace-package.md) | Host the Sanity Studio as its own workspace package | Accepted |
| [2026-09-24](./20260924-sanity-schema-changes-follow-expand-contract.md) | Sanity schema changes follow expand/contract | Accepted |
| [2026-09-24](./20260924-no-repository-fallback-for-public-site-content.md) | No repository fallback for Public Site content | Accepted |
| [2026-09-30](./20260930-site-settings-fall-back-to-code-when-sanity-is-down.md) | Site Settings fall back to code when Sanity is down | Accepted |
| [2026-10-18](./20261018-email-copy-lives-in-sanity.md) | Email copy lives in Sanity, rendered through the shared placeholder renderer | Accepted |
| [2026-10-18](./20261018-transactional-email-copy-falls-back-to-code.md) | Transactional email copy falls back to code when Sanity is down | Accepted |
| [2026-12-01](./20261201-system-copy-lives-in-sanity-with-a-code-fallback.md) | System copy lives in Sanity, with a code fallback | Accepted |
| [2026-12-02](./20261202-system-copy-is-grouped-by-section-without-a-preview.md) | System copy is grouped by section, without a preview | Accepted |

### Testing

| Date | Title | Status |
|------|-------|--------|
| [2025-02-04](./20250204-use-vitest-and-playwright-for-testing.md) | Use Vitest + Playwright for Testing | Accepted |

## Using Log4brains

We use [Log4brains](https://github.com/thomvaill/log4brains) to manage and browse ADRs.

```bash
# Preview ADRs in browser (with hot reload)
pnpm adr:preview

# Create a new ADR interactively
pnpm adr:new

# Build static site for deployment
pnpm adr:build
```

## More Information

- [Log4brains documentation](https://github.com/thomvaill/log4brains)
- [ADR GitHub organization](https://adr.github.io/)
- [Michael Nygard's article on ADRs](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions.html)
