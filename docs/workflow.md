# Workflow: from ticket to merge

## Essential Commands

```bash
pnpm dev                 # dev server, port 5173
pnpm lint                # ESLint + type generation + tsc — run before committing
pnpm test                # unit + integration
pnpm test:unit           # unit only
pnpm test:integration    # integration only — takes the database lock
pnpm test:e2e            # E2E — takes the database lock, read e2e/README.md first
pnpm db:types --local    # regenerate types from local Supabase
```

`pnpm build` and `pnpm start` produce and serve the production build.
`package.json` carries the rest — `test:ui`, `test:watch`, `test:coverage`.

## Mandatory Workflow

One of these steps is a gate: work does not continue past it without an
explicit yes.

1. Fetch and fast-forward `wt/main`
2. Create a worktree — never work directly in `wt/main`, every task gets its own
3. Read [AGENTS.md](../AGENTS.md) and what it routes to for the task
4. Write a detailed plan, in baby steps
5. **Wait for approval.** Do not start implementing without it.
6. Implement following TDD (red-green-refactor)
7. Run lint and the unit tests, plus `pnpm test:integration` or
   `pnpm test:e2e` only when the change reaches them (see
   [One Run At A Time](../e2e/README.md#one-run-at-a-time)).
   The pre-push hook runs lint and the changed unit tests; it never takes
   the database lock
8. **Open the PR as soon as the work is done** — not a gate, a duty. Once the
   code is written and local tests and lint are green, open it without asking.
   The PR runs the integration and an idempotent E2E suite in CI, more
   reliable than a local run, so opening the PR is how the work gets its
   trustworthy check.

## Definition of Done

- ⁠A task is not done if the linter is not passing for the whole project
- ⁠A task is not done if the tests are not green for the whole project — unit
  and lint locally, integration and E2E in the PR's CI. That CI run is the
  merge gate for the database suites: running them less often locally never
  means skipping them
- ⁠A task is not done if it has new behavior without tests to ensure the new behavior

## Commit Guidelines

- Minimal commits with detailed descriptions, so the work is reviewable commit
  by commit. Show the commit plan when planning.
- Run the related tests before committing.
- [Conventional Commits](https://www.conventionalcommits.org/):
  `{type}(optional scope): {description}`, imperative mood ("add", not
  "added"), `BREAKING CHANGE:` in the footer when applicable.

## GitHub Workflow

- ⁠Whenever the user has it, use the GitHub CLI to create pull requests
- ⁠PR titles should not use the Conventional Commit Style. Instead, they should add the Jira ticket(s) to the start of the title, like in "[WEB-923, WEB-924] Add rake tasks for failed searches import and book brief generation". If no Jira ticket exists, use "[NO-TICKET]" prefix.
- **A `WEB-n` in the PR title closes that ticket on merge.** The `Jira close on merge` Action moves every key in the title to `Feito`. A PR that only advances a ticket keeps the key out of the title and says "Part of WEB-123" in the description.
- The Jira tickets should also be in the description using keywords like "Solve WEB-123" or "Fixes WEB-123". For PRs without Jira tickets, use "Fixes NO-TICKET"
- Branches are named `web-123-<slug>`.
- Move a ticket to `Fazendo` when work starts and to `Em Revisão` when the PR opens, through the Atlassian MCP. Merging does the rest.
- Follow [the pull request template](../.github/pull_request_template.md) closely — every heading in it gets filled in

### Follow-up work

Resolve it in the PR at hand. A ticket is only for work that is both
actionable and critical and does not fit the current PR. Anything optional is
either done in the same PR or dropped - never handed out as a ticket by default.

Jira project `WEB` is on trial until 2026-11-27: see [the ADR](architecture/decisions/20261030-track-engineering-work-in-jira.md). `POS-` keys are old Linear tickets, read only.
