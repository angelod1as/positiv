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
import type { EventStatus } from "~types/database/entities.types"
import { getEventsInProgress } from "./event.server"

describe("getEventsInProgress", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const anEvent = (title: string, event_status: EventStatus) => {
    const start = new Date()
    start.setDate(start.getDate() + 14)
    return createTestEvent(tracker, kysely, {
      title,
      event_status,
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
      full_name: "In progress applicant",
      email: `in-progress-${Date.now()}-${Math.random()}@example.com`,
    })
    return createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: eventId,
      is_user_applied: true,
      ...overrides,
    })
  }

  it("lists only events with registrations open or closed", async () => {
    const open = await anEvent("In progress - open", "Registration Open")
    const closed = await anEvent("In progress - closed", "Registration Closed")
    const scheduled = await anEvent("In progress - scheduled", "Scheduled")
    const completed = await anEvent("In progress - completed", "Completed")

    const ids = (await getEventsInProgress()).map((event) => event.id)

    expect(ids).toContain(open.id)
    expect(ids).toContain(closed.id)
    expect(ids).not.toContain(scheduled.id)
    expect(ids).not.toContain(completed.id)
  })

  it("counts applications, accepted and paid, leaving withdrawn ones out", async () => {
    const event = await anEvent("In progress - numbers", "Registration Open")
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

    const found = (await getEventsInProgress()).find(
      (candidate) => candidate.id === event.id,
    )

    expect(found).toMatchObject({
      applications: 3,
      accepted: 2,
      paid: 1,
    })
  })

  it("gives an event nobody applied to zeros", async () => {
    const event = await anEvent("In progress - empty", "Registration Closed")

    const found = (await getEventsInProgress()).find(
      (candidate) => candidate.id === event.id,
    )

    expect(found).toMatchObject({ applications: 0, accepted: 0, paid: 0 })
  })
})
