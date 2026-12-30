import { describe, expect, it } from "vitest"
import { sql } from "kysely"
import { setupIntegrationTest } from "~/test/integration-setup"
import { participantApplicationStatusEnum } from "~types/database/entities.types"

// WEB-178: the database enum and the statuses the app offers are one list.
// no_response left both; a value in one and not the other is drift.
describe("application_status_enum", () => {
  const { kysely } = setupIntegrationTest()

  it("holds exactly the statuses the app offers, in order", async () => {
    const { rows } = await sql<{ value: string }>`
      SELECT unnest(enum_range(NULL::public.application_status_enum))::text AS value
    `.execute(kysely)

    expect(rows.map((row) => row.value)).toEqual(
      participantApplicationStatusEnum.options,
    )
  })

  it("keeps pending as the column default", async () => {
    const { rows } = await sql<{ column_default: string }>`
      SELECT column_default FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'event_participants'
         AND column_name = 'application_status'
    `.execute(kysely)

    expect(rows[0]?.column_default).toBe(
      "'pending'::application_status_enum",
    )
  })
})
