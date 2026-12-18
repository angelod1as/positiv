import { execFileSync, spawnSync } from "node:child_process"
import { mkdtempSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"

// The nightly backup used to alert on every single failure and on nothing
// else (WEB-152, WEB-153). Two failures in a month were a connection timeout
// to the VPS, the next night was fine, and each one still paged. What matters
// is a backup that keeps failing, or one that stops running at all, which no
// failure alert can ever see because there is no run to fail.
//
// The decisions live in two small scripts so they can be run against fixtures.
// The workflows only wire them to `gh api` and Telegram.
const root = join(import.meta.dirname, "..")
const health = join(root, "scripts", "backup-health.sh")
const retry = join(root, "scripts", "backup-retry.sh")

// 2026-12-18T12:00:00Z
const NOW = String(Date.UTC(2026, 11, 18, 12) / 1000)

type Run = { conclusion: string; updated_at: string }

function runs(...list: Run[]): string {
  return JSON.stringify({ workflow_runs: list })
}

const failure = (updated_at: string): Run => ({ conclusion: "failure", updated_at })
const success = (updated_at: string): Run => ({ conclusion: "success", updated_at })

function healthCheck(mode: "streak" | "stale", input: string, env: Record<string, string> = {}) {
  return execFileSync("bash", [health, mode], {
    input,
    encoding: "utf8",
    env: { ...process.env, NOW, ...env },
  })
}

describe("backup-health.sh streak", () => {
  const env = {
    FAILED_STEP: "Ensure backup directory exists on VPS",
    LAST_ERROR: "ssh: connect to host *** port 22: Connection timed out",
    RUN_URL: "https://github.com/o/r/actions/runs/1",
  }

  it("stays quiet on a failure that follows a good night", () => {
    const input = runs(success("2026-12-17T09:29:00Z"), success("2026-12-16T14:04:00Z"))

    expect(healthCheck("streak", input, env)).toBe("")
  })

  it("stays quiet when there is no history at all", () => {
    expect(healthCheck("streak", runs(), env)).toBe("")
  })

  it("alerts when the run before this one also failed", () => {
    const input = runs(failure("2026-12-17T09:29:00Z"), success("2026-12-16T14:04:00Z"))
    const message = healthCheck("streak", input, env)

    expect(message).toContain("2 runs in a row")
    expect(message).toContain("Ensure backup directory exists on VPS")
    expect(message).toContain("Connection timed out")
    expect(message).toContain("https://github.com/o/r/actions/runs/1")
  })

  it("says how long it has been since the last good backup", () => {
    const input = runs(failure("2026-12-17T09:29:00Z"), success("2026-12-16T14:04:00Z"))

    // 2026-12-16T14:04Z to 2026-12-18T12:00Z is 45 hours and 56 minutes
    expect(healthCheck("streak", input, env)).toContain("45 hours")
  })

  it("counts the whole streak, this run included", () => {
    const input = runs(
      failure("2026-12-17T09:29:00Z"),
      failure("2026-12-16T09:29:00Z"),
      failure("2026-12-15T09:29:00Z"),
      success("2026-12-14T09:29:00Z"),
    )

    expect(healthCheck("streak", input, env)).toContain("4 runs in a row")
  })

  it("ignores cancelled runs, which say nothing about the backup", () => {
    const input = runs(
      { conclusion: "cancelled", updated_at: "2026-12-17T09:29:00Z" },
      success("2026-12-16T14:04:00Z"),
    )

    expect(healthCheck("streak", input, env)).toBe("")
  })

  it("ignores a run that has not concluded", () => {
    const input = runs(
      { conclusion: null as unknown as string, updated_at: "2026-12-17T09:29:00Z" },
      success("2026-12-16T14:04:00Z"),
    )

    expect(healthCheck("streak", input, env)).toBe("")
  })

  it("still alerts when the history holds no good backup to point at", () => {
    const message = healthCheck("streak", runs(failure("2026-12-17T09:29:00Z")), env)

    expect(message).toContain("2 runs in a row")
    expect(message).toContain("no successful backup")
  })
})

describe("backup-health.sh stale", () => {
  const env = { RUN_URL: "https://github.com/o/r/actions/workflows/database-backup.yml" }

  it("stays quiet while the last good backup is recent", () => {
    // 2026-12-17T09:29Z is 26.5 hours before NOW
    expect(healthCheck("stale", runs(success("2026-12-17T09:29:00Z")), env)).toBe("")
  })

  it("tolerates the cron arriving hours late", () => {
    // 35 hours: past one missed night's delay, still inside the limit
    expect(healthCheck("stale", runs(success("2026-12-17T01:00:00Z")), env)).toBe("")
  })

  it("treats exactly the limit as still fine", () => {
    // 2026-12-17T00:00Z is exactly 36 hours before NOW
    expect(healthCheck("stale", runs(success("2026-12-17T00:00:00Z")), env)).toBe("")
  })

  it("alerts as soon as the last good backup is past the limit, not a whole hour later", () => {
    // 2026-12-16T23:30Z is 36.5 hours before NOW
    expect(healthCheck("stale", runs(success("2026-12-16T23:30:00Z")), env)).toContain("36 hours")
  })

  it("alerts once the last good backup is older than the limit", () => {
    const message = healthCheck("stale", runs(success("2026-12-16T14:04:00Z")), env)

    expect(message).toContain("45 hours")
    expect(message).toContain("https://github.com/o/r/actions/workflows/database-backup.yml")
  })

  it("alerts when the workflow has never succeeded", () => {
    expect(healthCheck("stale", runs(), env)).toContain("No successful database backup")
  })

  it("lets the limit be set", () => {
    const input = runs(success("2026-12-17T09:29:00Z"))

    expect(healthCheck("stale", input, { ...env, STALE_AFTER_HOURS: "24" })).toContain("26 hours")
  })
})

describe("backup-health.sh", () => {
  // `gh api` failing (rate limit, 5xx) leaves this script with empty input. That
  // must not read as "all is well": the caller treats silence as a healthy
  // backup, so the script has to fail instead.
  it.each(["streak", "stale"])("fails on empty input in %s mode", (mode) => {
    const result = spawnSync("bash", [health, mode], { input: "", encoding: "utf8" })

    expect(result.status).not.toBe(0)
  })

  it.each(["streak", "stale"])("fails on an API error body in %s mode", (mode) => {
    const result = spawnSync("bash", [health, mode], {
      input: JSON.stringify({ message: "API rate limit exceeded" }),
      encoding: "utf8",
    })

    expect(result.status).not.toBe(0)
  })

  it("refuses a mode it does not know", () => {
    const result = spawnSync("bash", [health, "nope"], { input: "{}", encoding: "utf8" })

    expect(result.status).not.toBe(0)
  })
})

describe("backup-retry.sh", () => {
  const dir = mkdtempSync(join(tmpdir(), "backup-retry-"))

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  // A command that fails `failures` times and then succeeds, counting calls.
  function flaky(name: string, failures: number): { command: string[]; counter: string } {
    const counter = join(dir, `${name}.count`)
    const script = join(dir, `${name}.sh`)

    writeFileSync(
      script,
      [
        "#!/usr/bin/env bash",
        `n=$(cat "${counter}" 2>/dev/null || echo 0)`,
        "n=$((n + 1))",
        `echo "$n" > "${counter}"`,
        `if [ "$n" -le ${failures} ]; then echo "ssh: connect to host x port 22: Connection timed out" >&2; exit 255; fi`,
      ].join("\n"),
    )

    return { command: ["bash", script], counter }
  }

  function run(command: string[], errorFile: string) {
    return spawnSync("bash", [retry, ...command], {
      encoding: "utf8",
      env: { ...process.env, BACKUP_RETRY_DELAYS: "0 0 0", BACKUP_LAST_ERROR_FILE: errorFile },
    })
  }

  it("runs a healthy command once", () => {
    const { command, counter } = flaky("healthy", 0)
    const result = run(command, join(dir, "healthy.err"))

    expect(result.status).toBe(0)
    expect(readFileSync(counter, "utf8").trim()).toBe("1")
  })

  it("absorbs a failure that clears on retry", () => {
    const { command, counter } = flaky("blip", 2)
    const result = run(command, join(dir, "blip.err"))

    expect(result.status).toBe(0)
    expect(readFileSync(counter, "utf8").trim()).toBe("3")
  })

  it("gives up after the last retry and passes the exit code on", () => {
    const { command, counter } = flaky("down", 99)
    const result = run(command, join(dir, "down.err"))

    expect(result.status).toBe(255)
    expect(readFileSync(counter, "utf8").trim()).toBe("4")
  })

  it("keeps the last error line for the alert", () => {
    const errorFile = join(dir, "last.err")
    const { command } = flaky("last", 99)

    run(command, errorFile)

    expect(readFileSync(errorFile, "utf8")).toContain("Connection timed out")
  })

  it("leaves no error behind when the command ends up working", () => {
    const errorFile = join(dir, "clean.err")
    const { command } = flaky("clean", 1)

    run(command, errorFile)

    expect(existsSync(errorFile)).toBe(false)
  })

  it("still shows the command's own error output in the log", () => {
    const { command } = flaky("log", 99)

    expect(run(command, join(dir, "log.err")).stderr).toContain("Connection timed out")
  })
})

describe("workflow wiring", () => {
  const workflows = join(root, ".github", "workflows")
  const backup = readFileSync(join(workflows, "database-backup.yml"), "utf8")
  const watchPath = join(workflows, "database-backup-watch.yml")

  function code(yaml: string): string {
    return yaml
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("#"))
      .join("\n")
  }

  it("reaches the VPS only through the retry wrapper, with a connect timeout", () => {
    const calls = code(backup)
      .split("\n")
      .filter((line) => /^\s*(ssh|scp) /.test(line) || /backup-retry\.sh (ssh|scp)/.test(line))

    expect(calls.length).toBeGreaterThanOrEqual(3)
    for (const line of calls) {
      expect(line).toContain("scripts/backup-retry.sh")
      expect(line).toContain("-o ConnectTimeout=20")
    }
  })

  it("no longer alerts on every failure", () => {
    expect(code(backup)).toContain("scripts/backup-health.sh streak")
    expect(code(backup)).toContain("steps.health.outputs.message != ''")
    expect(code(backup)).toContain("steps.health.outcome == 'failure'")
  })

  it("reads the history with a token that can only read workflow runs", () => {
    expect(code(backup)).toMatch(/permissions:\n\s+actions: read\n\s+contents: read/)
  })

  it("runs the health steps in bash with pipefail, so a failed gh api is not swallowed", () => {
    // The default `run:` shell is `bash -e {0}`, without pipefail: the exit
    // status of `gh api | backup-health.sh` would be the script's, never gh's.
    const watch = readFileSync(watchPath, "utf8")

    for (const yaml of [backup, watch]) {
      const step = yaml.slice(yaml.indexOf("id: health"))
      const run = step.slice(0, step.indexOf("run: |"))

      expect(run).toContain("shell: bash")
    }
  })

  it("bounds a stalled transfer, not only the connect", () => {
    const calls = code(backup)
      .split("\n")
      .filter((line) => line.includes("scripts/backup-retry.sh"))

    for (const line of calls) {
      expect(line).toContain("-o ServerAliveInterval=15 -o ServerAliveCountMax=4")
    }
  })

  it("has a daily watcher for a backup that stops running", () => {
    expect(existsSync(watchPath)).toBe(true)

    const watch = readFileSync(watchPath, "utf8")

    expect(watch).toMatch(/cron: '\d+ \d+ \* \* \*'/)
    expect(watch).toContain("workflow_dispatch:")
    expect(code(watch)).toContain("scripts/backup-health.sh stale")
    expect(code(watch)).toContain("uses: appleboy/telegram-action@")
    expect(code(watch)).toContain("to: ${{ secrets.TELEGRAM_CHAT_ID }}")
    expect(code(watch)).toContain("token: ${{ secrets.TELEGRAM_BOT_TOKEN }}")
  })
})
