import { execFile } from "node:child_process"
import { parseArgs } from "node:util"

// The Positiv application in Coolify, as in production.yml. Not a secret.
const COOLIFY_APP_UUID = "v4oo4owsw4wgsks40484w4wo"

export type LiveAppDeps = {
  env: Record<string, string | undefined>
  fetch: (
    url: string,
    init: { headers: Record<string, string>; signal: AbortSignal },
  ) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>
  git: (args: string[]) => Promise<{ code: number; stdout: string }>
}

type Deployment = {
  status?: unknown
  commit?: unknown
  finished_at?: unknown
  pull_request_id?: unknown
}

const TAKE = 20
const COOLIFY_TIMEOUT_MS = 30_000
// Coolify can record a ref such as HEAD instead of a sha, and git would resolve
// that against this clone rather than against what is live.
const FULL_SHA = /^[0-9a-f]{40}$/

const short = (sha: string) => sha.slice(0, 7)

// A green deploy-app job only asks Coolify to build, and a newer merge can
// replace that build. On 2026-12-08 a migration ran against production while
// the previous app was still serving, and that app rejected the migrated
// content. So a write to production first asks Coolify which commit finished
// deploying last, and goes ahead only when that commit contains the
// checked-out commit. A failed deployment leaves the previous
// container serving, so the last *finished* one is the live app.
export async function requireLiveApp(
  args: string[],
  migrationDir: string,
  { env, fetch, git }: LiveAppDeps,
): Promise<void> {
  const { values } = parseArgs({
    args,
    strict: false,
    options: {
      dataset: { type: "string" },
      "no-dry-run": { type: "boolean", default: false },
    },
  })
  if (values.dataset !== "production" || values["no-dry-run"] !== true) return

  // The whole tree, not only the migration: what runs is the checked-out
  // commit plus any local change, and the live app holds no local change.
  const changes = await git(["status", "--porcelain"])
  if (changes.stdout.trim() !== "") {
    throw new Error(
      `The working tree at ${migrationDir} has uncommitted changes, which the live app cannot contain. Run the migration from a clean checkout of main.`,
    )
  }

  // The checked-out commit, not the migration folder's last one: the app
  // change the migration depends on can land in a later commit.
  const migration = (await git(["rev-parse", "HEAD"])).stdout.trim()

  const { COOLIFY_URL, COOLIFY_READ_TOKEN } = env
  if (!COOLIFY_URL || !COOLIFY_READ_TOKEN) {
    throw new Error(
      "Set COOLIFY_URL and COOLIFY_READ_TOKEN (a Coolify token with the read ability) to check which commit is live before writing to production.",
    )
  }

  const response = await fetch(
    `${COOLIFY_URL.replace(/\/+$/, "")}/api/v1/deployments/applications/${COOLIFY_APP_UUID}?take=${TAKE}`,
    {
      headers: { Authorization: `Bearer ${COOLIFY_READ_TOKEN}` },
      signal: AbortSignal.timeout(COOLIFY_TIMEOUT_MS),
    },
  )
  if (!response.ok) {
    throw new Error(
      `Coolify answered ${response.status} when asked for the deployments. Check COOLIFY_URL and COOLIFY_READ_TOKEN.`,
    )
  }
  const body = (await response.json()) as { deployments?: unknown }
  const deployments: Deployment[] = Array.isArray(body.deployments)
    ? body.deployments
    : []
  // Pull request previews run elsewhere; only main's deployments are live.
  const finished = deployments
    .map((deployment) => ({
      ...deployment,
      finishedAt: Date.parse(String(deployment.finished_at)),
    }))
    .filter(
      (deployment): deployment is typeof deployment & { commit: string } =>
        deployment.status === "finished" &&
        typeof deployment.commit === "string" &&
        !deployment.pull_request_id &&
        !Number.isNaN(deployment.finishedAt),
    )
    .sort((a, b) => b.finishedAt - a.finishedAt)
  const live = finished[0]?.commit
  if (live === undefined) {
    throw new Error(
      `No finished deployment among the last ${TAKE} in Coolify: nothing tells which commit is live.`,
    )
  }
  if (!FULL_SHA.test(live)) {
    throw new Error(
      `Coolify's last finished deployment records "${live}", not a commit sha: nothing tells which commit is live.`,
    )
  }

  if ((await git(["cat-file", "-e", `${live}^{commit}`])).code !== 0) {
    if ((await git(["fetch", "origin", live])).code !== 0) {
      throw new Error(`Could not fetch the live commit ${live} from origin.`)
    }
  }

  const contains = await git(["merge-base", "--is-ancestor", migration, live])
  if (contains.code === 0) return
  if (contains.code === 1) {
    throw new Error(
      `The live app runs ${short(live)}, which does not contain the checked-out commit ${short(migration)}. Check out main once the migration is merged, wait for the deployment of a commit that contains it, then run it again.`,
    )
  }
  throw new Error(`git could not compare ${short(migration)} with ${short(live)}.`)
}

export function liveAppDeps(cwd: string): LiveAppDeps {
  return {
    env: process.env,
    fetch: (url, init) => globalThis.fetch(url, init),
    git: (args) =>
      new Promise((resolve) => {
        execFile("git", args, { cwd }, (error, stdout) => {
          const code = error
            ? typeof error.code === "number"
              ? error.code
              : 1
            : 0
          resolve({ code, stdout })
        })
      }),
  }
}
