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
import { countPaidApplications } from "./event-participants.server"

// The event page's Pagos counts the same people as its applications table:
// standing applications from profiles that were not rejected.
describe("countPaidApplications", () => {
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

  const aPaidApplicant = async (
    eventId: string,
    {
      is_user_applied = true,
      approved_to_attend = "approved" as const,
      paid = true,
    }: {
      is_user_applied?: boolean
      approved_to_attend?: "approved" | "rejected"
      paid?: boolean
    } = {},
  ) => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Paid applicant",
      email: `paid-applicant-${Date.now()}-${Math.random()}@example.com`,
      approved_to_attend,
    })
    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: eventId,
      is_user_applied,
      application_status: "finalised",
    })
    if (paid) {
      await createTestPayment(tracker, kysely, {
        event_participant_id: participant.id,
        kind: "manual",
        status: "paid",
      })
    }
    return participant
  }

  it("counts paid applications, leaving out withdrawn, rejected and other events", async () => {
    const event = await anEvent("Paid count - counted")
    const other = await anEvent("Paid count - other event")
    await aPaidApplicant(event.id)
    await aPaidApplicant(event.id)
    await aPaidApplicant(event.id, { paid: false })
    await aPaidApplicant(event.id, { is_user_applied: false })
    await aPaidApplicant(event.id, { approved_to_attend: "rejected" })
    await aPaidApplicant(other.id)

    expect(await countPaidApplications(event.id)).toBe(2)
  })

  it("gives an event nobody paid for zero", async () => {
    const event = await anEvent("Paid count - empty")

    expect(await countPaidApplications(event.id)).toBe(0)
  })
})
