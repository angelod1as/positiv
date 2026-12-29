import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { sql, type Kysely, type Transaction } from "kysely"
import type { Database } from "~/types/database/kysely.types"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"

const SCRIPT = readFileSync(
  resolve(__dirname, "../../scripts/web-178/did-not-respond-backfill.sql"),
  "utf8",
)

// The script touches the whole table, so each test runs it inside a
// transaction that is rolled back: the shared test database keeps its rows.
class Rollback extends Error {}

async function withBackfill<T>(
  kysely: Kysely<Database>,
  runs: number,
  read: (trx: Transaction<Database>) => Promise<T>,
): Promise<T> {
  let result: T | undefined
  await kysely
    .transaction()
    .execute(async (trx) => {
      for (let run = 0; run < runs; run++) {
        await sql.raw(SCRIPT).execute(trx)
      }
      result = await read(trx)
      throw new Rollback()
    })
    .catch((error: unknown) => {
      if (!(error instanceof Rollback)) throw error
    })
  return result as T
}

describe("WEB-178 did-not-respond backfill SQL", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let counter = 0

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  async function application(
    data: Partial<Parameters<typeof createTestEventParticipant>[2]>,
  ) {
    counter++
    const event = await createTestEvent(tracker, kysely, {
      title: `Backfill party ${counter}`,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `web-178-backfill-${Date.now()}-${counter}@example.com`,
    })
    return createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      ...data,
    })
  }

  const readRows = (ids: string[]) => (trx: Transaction<Database>) =>
    trx
      .selectFrom("event_participants")
      .select(["id", "application_status", "did_not_respond"])
      .where("id", "in", ids)
      .execute()

  it("moves an old no_response application to finalised, ticked", async () => {
    const old = await application({
      application_status: "no_response",
      attendance_status: "not-selected",
    })

    const [row] = await withBackfill(kysely, 1, readRows([old.id]))

    expect(row).toMatchObject({
      application_status: "finalised",
      did_not_respond: true,
    })
  })

  it.each([
    "Não respondeu as mensagens",
    "NAO RESPONDEU",
    "ficou sem resposta",
    "Sem retôrno depois do segundo contato",
  ])("ticks a finalised application whose notes say %j", async (notes) => {
    const noted = await application({
      application_status: "finalised",
      admin_general_notes: notes,
    })

    const [row] = await withBackfill(kysely, 1, readRows([noted.id]))

    expect(row).toMatchObject({
      application_status: "finalised",
      did_not_respond: true,
    })
  })

  it("leaves other applications alone", async () => {
    const answered = await application({
      application_status: "finalised",
      admin_general_notes: "Respondeu rápido, tudo certo",
    })
    const answeredBadly = await application({
      application_status: "finalised",
      admin_general_notes: "Ele não respondeu direito, monossilábico",
    })
    const talking = await application({
      application_status: "talking",
      admin_general_notes: "sem resposta ainda",
    })

    const rows = await withBackfill(
      kysely,
      1,
      readRows([answered.id, answeredBadly.id, talking.id]),
    )

    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row.did_not_respond).toBe(false)
    }
    expect(rows.find((r) => r.id === talking.id)?.application_status).toBe(
      "talking",
    )
  })

  it("is idempotent: a second run changes nothing more", async () => {
    const old = await application({ application_status: "no_response" })
    const noted = await application({
      application_status: "finalised",
      admin_general_notes: "sem retorno",
    })

    const rows = await withBackfill(kysely, 2, readRows([old.id, noted.id]))

    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row).toMatchObject({
        application_status: "finalised",
        did_not_respond: true,
      })
    }
  })
})
