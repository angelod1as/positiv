import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it, vi } from "vitest"

import { type LiveAppDeps, requireLiveApp } from "./live-app"

const DIR = "/repo/studio/migrations/some-migration"
const MIGRATION = "a".repeat(40)
const LIVE = "b".repeat(40)
const ENV = { COOLIFY_URL: "https://coolify.example/", COOLIFY_READ_TOKEN: "t" }

type Git = Record<string, { code: number; stdout?: string }>

function deps({
  env = ENV,
  deployments = [{ status: "finished", commit: LIVE, finished_at: "2026-12-08T20:11:58Z" }],
  response,
  git = {},
}: {
  env?: Record<string, string | undefined>
  deployments?: Record<string, unknown>[]
  response?: { ok: boolean; status: number; json: () => Promise<unknown> }
  git?: Git
} = {}) {
  const answers: Git = {
    [`status --porcelain`]: { code: 0, stdout: "" },
    [`rev-parse HEAD`]: { code: 0, stdout: `${MIGRATION}\n` },
    [`cat-file -e ${LIVE}^{commit}`]: { code: 0 },
    [`merge-base --is-ancestor ${MIGRATION} ${LIVE}`]: { code: 0 },
    ...git,
  }
  const result = {
    env,
    fetch: vi.fn(async () =>
      response ?? { ok: true, status: 200, json: async () => ({ deployments }) },
    ),
    git: vi.fn(async (args: string[]) => {
      const answer = answers[args.join(" ")]
      if (!answer) throw new Error(`unexpected git ${args.join(" ")}`)
      return { code: answer.code, stdout: answer.stdout ?? "" }
    }),
  } satisfies LiveAppDeps
  return result
}

const PRODUCTION = ["--dataset", "production", "--no-dry-run"]

describe("requireLiveApp", () => {
  it.each([
    ["a dry run against production", ["--dataset", "production"]],
    ["a write to development", ["--dataset", "development", "--no-dry-run"]],
    ["no dataset at all", []],
  ])("lets %s through without asking anyone", async (_, args) => {
    const fake = deps()
    await requireLiveApp(args, DIR, fake)
    expect(fake.fetch).not.toHaveBeenCalled()
    expect(fake.git).not.toHaveBeenCalled()
  })

  it("lets the write through once the live app contains the migration", async () => {
    const fake = deps()
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).resolves.toBeUndefined()
    expect(fake.fetch).toHaveBeenCalledWith(
      "https://coolify.example/api/v1/deployments/applications/v4oo4owsw4wgsks40484w4wo?take=20",
      expect.objectContaining({ headers: { Authorization: "Bearer t" } }),
    )
  })

  it("refuses while the live app is older than the migration", async () => {
    const fake = deps({
      git: { [`merge-base --is-ancestor ${MIGRATION} ${LIVE}`]: { code: 1 } },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      `The live app runs ${LIVE.slice(0, 7)}, which does not contain the checked-out commit ${MIGRATION.slice(0, 7)}`,
    )
  })

  it("reads the live commit from the deployment that finished last", async () => {
    const older = "c".repeat(40)
    const fake = deps({
      deployments: [
        { status: "in_progress", commit: "d".repeat(40) },
        { status: "failed", commit: "e".repeat(40), finished_at: "2026-12-08T21:00:00Z" },
        { status: "finished", commit: older, finished_at: "2026-12-08T19:00:00Z" },
        { status: "finished", commit: LIVE, finished_at: "2026-12-08T20:11:58Z" },
      ],
    })
    await requireLiveApp(PRODUCTION, DIR, fake)
    expect(fake.git).toHaveBeenCalledWith(["merge-base", "--is-ancestor", MIGRATION, LIVE])
  })

  it("takes a rollback to an older commit as the live app", async () => {
    const older = "c".repeat(40)
    const fake = deps({
      deployments: [
        { status: "finished", commit: older, finished_at: "2026-12-08T21:00:00Z" },
        { status: "finished", commit: LIVE, finished_at: "2026-12-08T20:11:58Z" },
      ],
      git: {
        [`cat-file -e ${older}^{commit}`]: { code: 0 },
        [`merge-base --is-ancestor ${MIGRATION} ${older}`]: { code: 1 },
      },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      `The live app runs ${older.slice(0, 7)}`,
    )
  })

  it("refuses when the last finished deployment records no sha", async () => {
    const fake = deps({
      deployments: [
        { status: "finished", commit: "HEAD", finished_at: "2026-12-08T21:00:00Z" },
        { status: "finished", commit: LIVE, finished_at: "2026-12-08T20:11:58Z" },
      ],
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      'records "HEAD", not a commit sha',
    )
  })

  it("ignores pull request previews and deployments without a finish time", async () => {
    const fake = deps({
      deployments: [
        { status: "finished", commit: "c".repeat(40), pull_request_id: 12, finished_at: "2026-12-08T21:00:00Z" },
        { status: "finished", commit: "d".repeat(40) },
        { status: "finished", commit: LIVE, pull_request_id: 0, finished_at: "2026-12-08T20:11:58Z" },
      ],
    })
    await requireLiveApp(PRODUCTION, DIR, fake)
    expect(fake.git).toHaveBeenCalledWith(["merge-base", "--is-ancestor", MIGRATION, LIVE])
  })

  it("gives up on a Coolify that does not answer in time", async () => {
    const fake = deps()
    await requireLiveApp(PRODUCTION, DIR, fake)
    expect(fake.fetch.mock.calls[0]).toEqual([
      expect.any(String),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ])
  })

  it("fetches the live commit when this clone does not have it yet", async () => {
    const fake = deps({
      git: {
        [`cat-file -e ${LIVE}^{commit}`]: { code: 1 },
        [`fetch origin ${LIVE}`]: { code: 0 },
      },
    })
    await requireLiveApp(PRODUCTION, DIR, fake)
    expect(fake.git).toHaveBeenCalledWith(["fetch", "origin", LIVE])
  })

  it("refuses when the live commit cannot be fetched", async () => {
    const fake = deps({
      git: {
        [`cat-file -e ${LIVE}^{commit}`]: { code: 1 },
        [`fetch origin ${LIVE}`]: { code: 128 },
      },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      `Could not fetch the live commit ${LIVE}`,
    )
  })

  it("refuses a working tree with uncommitted changes anywhere", async () => {
    const fake = deps({
      git: { [`status --porcelain`]: { code: 0, stdout: " M app/root.tsx\n" } },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      "has uncommitted changes",
    )
  })

  it.each([["COOLIFY_URL"], ["COOLIFY_READ_TOKEN"]])(
    "refuses without %s rather than guess what is live",
    async (name) => {
      const fake = deps({ env: { ...ENV, [name]: undefined } })
      await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
        "Set COOLIFY_URL and COOLIFY_READ_TOKEN",
      )
      expect(fake.fetch).not.toHaveBeenCalled()
    },
  )

  it("refuses when Coolify does not answer", async () => {
    const fake = deps({
      response: { ok: false, status: 401, json: async () => ({}) },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      "Coolify answered 401",
    )
  })

  it("refuses when Coolify answers without a list of deployments", async () => {
    const fake = deps({
      response: { ok: true, status: 200, json: async () => ({ deployments: "nope" }) },
    })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      "No finished deployment",
    )
  })

  it("refuses when no deployment has finished", async () => {
    const fake = deps({ deployments: [{ status: "in_progress", commit: LIVE }] })
    await expect(requireLiveApp(PRODUCTION, DIR, fake)).rejects.toThrow(
      "No finished deployment among the last 20",
    )
  })
})

describe("every migration", () => {
  // Already run against production, and deleted by WEB-126.
  const RUN_BEFORE_THE_CHECK = new Set(["rules-from-current-text", "rules-to-callouts"])

  it("checks the live app before it writes", () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const clis = readdirSync(here, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !RUN_BEFORE_THE_CHECK.has(entry.name))
      .map((entry) => join(here, entry.name, "cli.ts"))
      .filter((path) => existsSync(path))
    expect(clis.length).toBeGreaterThan(0)
    for (const cli of clis) {
      expect(readFileSync(cli, "utf8"), cli).toContain("await requireLiveApp(")
    }
  })
})
