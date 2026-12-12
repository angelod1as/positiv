import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = join(process.cwd(), 'scripts', 'with-db-lock.sh')

let workDir: string
let lockDir: string

function runLocked(command: string, extraEnv: Record<string, string> = {}) {
  return new Promise<{ code: number; stdout: string; stderr: string }>(resolve => {
    const child = spawn(SCRIPT, ['sh', '-c', command], {
      env: { ...process.env, DB_LOCK_DIR: lockDir, ...extraEnv },
    })

    let stdout = ''
    let stderr = ''
    child.stdout.on('data', chunk => (stdout += chunk))
    child.stderr.on('data', chunk => (stderr += chunk))
    child.on('close', code => resolve({ code: code ?? -1, stdout, stderr }))
  })
}

const GIVE_UP_SOON = { DB_LOCK_WAIT_TIMEOUT: '2', DB_LOCK_POLL_INTERVAL: '1' }

function writeOwner(pid: number) {
  mkdirSync(lockDir, { recursive: true })
  const now = Math.floor(Date.now() / 1000)
  writeFileSync(join(lockDir, 'owner'), `pid=${pid}\nworktree=/elsewhere\nstarted=${now}\n`)
}

// Stands in for a system command, to force an interleaving that otherwise takes luck
function shim(name: string, body: string) {
  mkdirSync(join(workDir, 'bin'), { recursive: true })
  writeFileSync(join(workDir, 'bin', name), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
}

function shimmedPath() {
  return { PATH: `${join(workDir, 'bin')}:${process.env.PATH}` }
}

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'db-lock-'))
  lockDir = join(workDir, 'lock')
})

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true })
})

describe('with-db-lock', () => {
  it('runs the command it was given', async () => {
    const result = await runLocked('echo ran')

    expect(result.stdout).toContain('ran')
  })

  it('forwards the exit code so a failing suite still fails', async () => {
    const result = await runLocked('exit 3')

    expect(result.code).toBe(3)
  })

  it('hands the command a run id and a port', async () => {
    const result = await runLocked('echo "id=$E2E_RUN_ID port=$E2E_PORT"')

    expect(result.stdout).toMatch(/id=[a-z0-9]+ port=\d+/)
  })

  it('keeps a run id and port the caller already chose', async () => {
    const result = await runLocked('echo "id=$E2E_RUN_ID port=$E2E_PORT"', {
      E2E_RUN_ID: 'chosen',
      E2E_PORT: '5399',
    })

    expect(result.stdout).toContain('id=chosen port=5399')
  })

  it('never lets two runs overlap', async () => {
    const trace = join(workDir, 'trace')
    const command = `echo start >> ${trace}; sleep 0.4; echo end >> ${trace}`

    await Promise.all([runLocked(command), runLocked(command)])

    expect(readFileSync(trace, 'utf8')).toBe('start\nend\nstart\nend\n')
  })

  it('never lets two runs take the lock when mkdir succeeds for both', async () => {
    // Ubuntu 26.04 ships a mkdir that checks first and creates second, so two
    // racing runs can both be told they made the directory
    shim('mkdir', 'exec /bin/mkdir -p "$@"')
    writeOwner(process.pid)

    const result = await runLocked('echo SHOULD_NOT_RUN', { ...shimmedPath(), ...GIVE_UP_SOON })

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('SHOULD_NOT_RUN')
  })

  it('does not clear a lock that changed hands while it was being judged', async () => {
    // The first read of the owner sees a finished run; by the time it has been
    // judged, a live run holds the lock
    writeOwner(999999)
    const owner = join(lockDir, 'owner')
    shim(
      'sed',
      `out="$(/usr/bin/sed "$@")"
if [ ! -e "${workDir}/swapped" ]; then
  : > "${workDir}/swapped"
  printf 'pid=${process.pid}\\nstarted=%s\\n' "$(date +%s)" > "${owner}"
fi
echo "$out"`
    )

    const result = await runLocked('echo SHOULD_NOT_RUN', { ...shimmedPath(), ...GIVE_UP_SOON })

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('SHOULD_NOT_RUN')
  })

  it('leaves an abandoned lock to the run already clearing it', async () => {
    writeOwner(999999)
    writeFileSync(`${lockDir}.clearing`, '')

    const result = await runLocked('echo SHOULD_NOT_RUN', GIVE_UP_SOON)

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('SHOULD_NOT_RUN')
  })

  it('takes over when the run clearing a lock died halfway', async () => {
    writeOwner(999999)
    writeFileSync(`${lockDir}.clearing`, '')
    const longAgo = new Date(Date.now() - 60_000)
    utimesSync(`${lockDir}.clearing`, longAgo, longAgo)

    const result = await runLocked('echo took-over', { DB_LOCK_CLAIM_GRACE: '5', ...GIVE_UP_SOON })

    expect(result.stdout).toContain('took-over')
  })

  it('releases the lock when the command fails', async () => {
    await runLocked('exit 1')
    const result = await runLocked('echo second-run')

    expect(result.stdout).toContain('second-run')
  })

  it('takes over a lock whose owner is gone', async () => {
    mkdirSync(lockDir, { recursive: true })
    writeFileSync(join(lockDir, 'owner'), 'pid=999999\nworktree=/gone\nstarted=1\n')

    const result = await runLocked('echo took-over', { DB_LOCK_WAIT_TIMEOUT: '10' })

    expect(result.stdout).toContain('took-over')
  })

  it('takes over a lock nobody claimed once the grace period is over', async () => {
    mkdirSync(lockDir, { recursive: true })
    const longAgo = new Date(Date.now() - 60_000)
    utimesSync(lockDir, longAgo, longAgo)

    const result = await runLocked('echo took-over', { DB_LOCK_CLAIM_GRACE: '5', DB_LOCK_WAIT_TIMEOUT: '10' })

    expect(result.stdout).toContain('took-over')
  })

  it('keeps waiting for a live holder whose start time is unreadable', async () => {
    mkdirSync(lockDir, { recursive: true })
    writeFileSync(join(lockDir, 'owner'), `pid=${process.pid}\nworktree=/elsewhere\nstarted=12abc\n`)
    const longAgo = new Date(Date.now() - 60_000)
    utimesSync(lockDir, longAgo, longAgo)

    const result = await runLocked('echo SHOULD_NOT_RUN', {
      DB_LOCK_CLAIM_GRACE: '1',
      DB_LOCK_STALE_AFTER: '1800',
      DB_LOCK_WAIT_TIMEOUT: '2',
      DB_LOCK_POLL_INTERVAL: '1',
    })

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('SHOULD_NOT_RUN')
  })

  it.each([
    ['DB_LOCK_POLL_INTERVAL', '0.5'],
    ['DB_LOCK_POLL_INTERVAL', '08'],
    ['DB_LOCK_POLL_INTERVAL', '0'],
    ['DB_LOCK_WAIT_TIMEOUT', '99999999999999999999'],
  ])('refuses %s=%s', async (name, value) => {
    const result = await runLocked('echo SHOULD_NOT_RUN', { [name]: value })

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('SHOULD_NOT_RUN')
    expect(result.stderr).toContain(name)
  })

  it('gives up rather than waiting forever on a live holder', async () => {
    const blocker = runLocked('sleep 3')
    await new Promise(resolve => setTimeout(resolve, 300))

    const result = await runLocked('echo never', { DB_LOCK_WAIT_TIMEOUT: '1' })
    await blocker

    expect(result.code).not.toBe(0)
    expect(result.stdout).not.toContain('never')
  }, 10000)
})

describe('the scripts that reach the shared database', () => {
  const scripts = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')).scripts as Record<
    string,
    string
  >

  it.each(['test:e2e', 'test:e2e:ui', 'test:integration', 'test:integration:changed'])(
    '%s waits for its turn',
    name => {
      expect(scripts[name]).toContain('scripts/with-db-lock.sh')
    }
  )
})
