import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import { recordRulesVisit } from "./record-rules-visit.server"

describe("recordRulesVisit", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const createEvent = (title: string) =>
    createTestEvent(tracker, kysely, {
      title,
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 86400000).toISOString(),
    })

  const createProfile = (name: string) =>
    createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: name,
      email: `${name.toLowerCase().replaceAll(" ", "-")}-${Date.now()}-${Math.random()}@example.com`,
    })

  const visitedAt = async (registrationId: string) => {
    const row = await kysely
      .selectFrom("event_participants")
      .select("rules_visited_at")
      .where("id", "=", registrationId)
      .executeTakeFirstOrThrow()
    return row.rules_visited_at
  }

  it("records the first visit of a participant of the party", async () => {
    const event = await createEvent("WEB-179 Party")
    const profile = await createProfile("Rules Reader")
    const registration = await createTestEventParticipant(tracker, kysely, {
      event_id: event.id,
      profile_id: profile.id,
      is_user_applied: true,
    })

    const before = Date.now()
    await recordRulesVisit({ profileId: profile.id, eventId: event.id })

    const recorded = await visitedAt(registration.id)
    expect(recorded).not.toBeNull()
    expect(new Date(recorded as string | Date).getTime()).toBeGreaterThanOrEqual(
      before - 5000,
    )
  })

  it("keeps the date of the first visit on a second one", async () => {
    const event = await createEvent("WEB-179 Party Twice")
    const profile = await createProfile("Rules Rereader")
    const firstVisit = "2026-12-01T12:00:00.000Z"
    const registration = await createTestEventParticipant(tracker, kysely, {
      event_id: event.id,
      profile_id: profile.id,
      is_user_applied: true,
      rules_visited_at: firstVisit,
    })

    await recordRulesVisit({ profileId: profile.id, eventId: event.id })

    expect(new Date((await visitedAt(registration.id)) as string | Date)).toEqual(
      new Date(firstVisit),
    )
  })

  it("records nothing for someone who is not a participant of that party", async () => {
    const party = await createEvent("WEB-179 Linked Party")
    const otherParty = await createEvent("WEB-179 Other Party")
    const profile = await createProfile("Other Guest")
    const registration = await createTestEventParticipant(tracker, kysely, {
      event_id: otherParty.id,
      profile_id: profile.id,
      is_user_applied: true,
    })

    await recordRulesVisit({ profileId: profile.id, eventId: party.id })

    expect(await visitedAt(registration.id)).toBeNull()
    const onLinkedParty = await kysely
      .selectFrom("event_participants")
      .select("id")
      .where("event_id", "=", party.id)
      .execute()
    expect(onLinkedParty).toEqual([])
  })

  it("records nothing for someone who cancelled their application", async () => {
    const event = await createEvent("WEB-179 Party Cancelled")
    const profile = await createProfile("Cancelled Guest")
    const registration = await createTestEventParticipant(tracker, kysely, {
      event_id: event.id,
      profile_id: profile.id,
      is_user_applied: false,
    })

    await recordRulesVisit({ profileId: profile.id, eventId: event.id })

    expect(await visitedAt(registration.id)).toBeNull()
  })
})
