# Content migrations

One-shot scripts that rewrite existing content after a schema change, run by
hand once per dataset — `development` first, then `production` — and **deleted
once they have run against `production`**. They read as live code but are dead
after their single run, and re-running one can clobber Editors' content.

A migration is step 2 of
[Sanity schema changes follow expand/contract](../../docs/architecture/decisions/20260924-sanity-schema-changes-follow-expand-contract.md):
the new field already exists in the deployed Studio, and the app does not read
it yet.

The record of how `production`'s content got its shape is git history, not the
tree: the commit that deletes a migration names the migration and the date it
was applied to `production`.

## How to do a one-shot migration

1. **Create it.** Either `pnpm --filter studio exec sanity migrations create
   "<title>"`, or — as the now-deleted ones did (see git history) — a `cli.ts`
   run through `sanity
   exec migrations/<name>/cli.ts --with-user-token --`, which forces `--dataset`
   instead of letting it default to `development`.
2. **Dry-run by default.** The script prints what it would write and changes
   nothing until you pass `--no-dry-run`.
3. **Always pass `--dataset` explicitly.** Without it the CLI takes the dataset
   from `sanity.cli.ts`, which is `development` unless `SANITY_STUDIO_DATASET`
   is set.
4. **Make it idempotent.** Running it twice must leave the content as running it
   once does — `createOrReplace` or `createIfNotExists` on a fixed id, or a
   patch that only touches documents that exist.
5. **Run `development` first, then `production`.** Dry-run, apply with
   `--no-dry-run`, check the Studio, then repeat against `production`.
6. **Wait for the live app, and let the script check it.** A green
   `deploy-app` job only asks Coolify to build, and a newer merge can replace
   that build; on 2026-12-08 a migration ran while the previous app was still
   serving, and that app rejected the migrated content. So every `cli.ts`
   calls `requireLiveApp` from [`live-app.ts`](live-app.ts) before it writes.
   With `--dataset production --no-dry-run`, it asks Coolify which commit
   finished deploying last and refuses unless that commit contains the
   checked-out commit, so run it from `main` once the migration and the app
   change it needs are merged. It needs `COOLIFY_URL` and `COOLIFY_READ_TOKEN` (a
   token with only the read ability) in the shell that runs it, and refuses
   without them. Dry runs and `development` skip the check.

   An agent has the Coolify MCP and proves the deploy with it instead of asking
   for those two values: `list_deployments` for the application
   `v4oo4owsw4wgsks40484w4wo`, whose last *finished* deployment that is not a
   pull request preview must contain the checked-out commit, on a clean tree.
   Only once that proof holds, and when `COOLIFY_URL` and `COOLIFY_READ_TOKEN`
   are not set, the agent runs a temporary copy of `cli.ts` without the
   `requireLiveApp` lines, in the same folder, and deletes it afterwards.
   Without the proof, it does not write.
7. **Delete the script once it has run against `production`,** and say so in the
   deletion commit message — the migration's name and the date it was applied.
   Do not keep it around: a re-run (including a retry after a half-failed
   deploy) can silently overwrite an Editor's changes.

If a migration leaves behind code that other parts of the Studio still use —
the way `code-of-conduct-to-page` left the page content the seed writes — move
that code out of `migrations/` into its real home before deleting the
migration.
