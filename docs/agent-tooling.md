# Claude Code settings and MCP servers

Two files, different lifecycles. Getting this wrong is how database
credentials once ended up committed.

**This repository is public.** When Claude Code records an approved command it
stores the command *verbatim* — so approving `SECRET=value some-command` writes
that secret into `settings.local.json`. Never pass a credential inline on a
command line; use an env file or a secret manager. `settings.json` carries deny
rules for the common cases, but they are a backstop, not a substitute.

The `coolify` MCP server in `.mcp.json` reads `POSITIV_COOLIFY_DOMAIN` and
`POSITIV_COOLIFY_TOKEN` from the shell profile (`~/.zshrc`) — not from `.env`
and not through varlock, so the token never lands in a versioned file.

The `umami` MCP server works the same way with `POSITIV_UMAMI_URL` and
`POSITIV_UMAMI_API_KEY`: Umami's own read-only MCP endpoint, authenticated by an
API key of a user whose only access is View only on the Positiv website. It
lists funnels and reports, runs funnels and counts events; it cannot change
anything. Never put the key on a command line or in a versioned file.
`list_websites` comes back empty for a view-only team member: pass the website
ID directly, the `data-website-id` on <https://positivparty.com>.

## Local Supabase stack across worktrees

The `kong` container bind-mounts `supabase/templates/*.html` from the worktree
that ran `supabase start`. If that worktree is removed or its
`supabase/templates` is replaced (for example by recreating the worktree),
`kong` exits (code 127) and local login fails with `AuthRetryableFetchError`.

- Start the stack from a stable worktree (`wt/main`), never from a feature
  worktree that will be removed.
- Use `pnpm exec supabase` for every Supabase command (the CLI version pinned
  in `package.json`), never the Homebrew `supabase`: older Homebrew versions do
  not read `config.toml`.
- After removing a worktree, check `docker ps`. If `kong` is down, run
  `pnpm exec supabase stop` then `pnpm exec supabase start` from `wt/main`.
  `stop` keeps the data volumes, so no `supabase db reset` is needed.
