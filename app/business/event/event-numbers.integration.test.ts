import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestPayment,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { getEventNumbers } from "./event.server"

// The event page counts the way the dashboard's event cards do, so the two
// never disagree about the same event.
describe("getEventNumbers", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const anEvent = (title: string) => {
    const start = new Date()
    start.setDate(start.getDate() + 14)
    return createTestEvent(tracker, kysely, {
      title,
      event_status: "Registration Open",
      time_event_start: start.toISOString(),
      time_event_end: new Date(start.getTime() + 3600000).toISOString(),
    })
  }

  const anApplicant = async (
    eventId: string,
    overrides: {
      application_status?: "pending" | "finalised"
      is_user_applied?: boolean
    } = {},
  ) => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Event numbers applicant",
      email: `event-numbers-${Date.now()}-${Math.random()}@example.com`,
    })
    return createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: eventId,
      is_user_applied: true,
      ...overrides,
    })
  }

  it("counts applications, accepted and paid, leaving withdrawn ones out", async () => {
    const event = await anEvent("Event numbers - counted")
    const other = await anEvent("Event numbers - other event")
    await anApplicant(event.id)
    await anApplicant(event.id, { application_status: "finalised" })
    const paid = await anApplicant(event.id, { application_status: "finalised" })
    await createTestPayment(tracker, kysely, {
      event_participant_id: paid.id,
      kind: "manual",
      status: "paid",
    })
    await anApplicant(event.id, {
      application_status: "finalised",
      is_user_applied: false,
    })
    await anApplicant(other.id, { application_status: "finalised" })

    expect(await getEventNumbers(event.id)).toEqual({
      applications: 3,
      accepted: 2,
      paid: 1,
    })
  })

  it("gives an event nobody applied to zeros", async () => {
    const event = await anEvent("Event numbers - empty")

    expect(await getEventNumbers(event.id)).toEqual({
      applications: 0,
      accepted: 0,
      paid: 0,
    })
  })
})
