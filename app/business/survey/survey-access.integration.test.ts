import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  isSurveyEnabled,
  setSurveyEnabled,
} from "~/business/settings/app-settings.server"
import { findSurveyAccess, findSurveyEvent } from "./survey-access.server"

describe("reading what decides who answers an event's survey", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string
  let profileId: string

  beforeEach(async () => {
    const event = await createTestEvent(tracker, kysely, {
      title: "Survey access event",
      event_status: "Completed",
      time_event_start: "2026-12-09T22:00:00.000Z",
      time_event_end: "2026-12-10T05:00:00.000Z",
    })
    eventId = event.id

    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `survey-${randomUUID()}@test.com`,
      full_name: "Survey Person",
    })
    profileId = profile.id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("reads the event and the person's attendance", async () => {
    await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profileId,
      attendance_status: "attended",
    })

    const found = await findSurveyEvent(eventId, profileId)

    expect(found).toEqual({
      event: {
        title: "Survey access event",
        time_event_start: new Date("2026-12-09T22:00:00.000Z").toISOString(),
        time_event_end: new Date("2026-12-10T05:00:00.000Z").toISOString(),
      },
      attendance: "attended",
    })
  })

  it("gives no attendance for someone who never took part", async () => {
    const found = await findSurveyEvent(eventId, profileId)

    expect(found.attendance).toBeNull()
  })

  it("does not take another person's attendance", async () => {
    const other = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `other-${randomUUID()}@test.com`,
      full_name: "Other Person",
    })
    await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: other.id,
      attendance_status: "attended",
    })

    const found = await findSurveyEvent(eventId, profileId)

    expect(found.attendance).toBeNull()
  })

  it("does not take the person's attendance at another event", async () => {
    const other = await createTestEvent(tracker, kysely, {
      title: "Another event",
      event_status: "Completed",
    })
    await createTestEventParticipant(tracker, kysely, {
      event_id: other.id,
      profile_id: profileId,
      attendance_status: "attended",
    })

    const found = await findSurveyEvent(eventId, profileId)

    expect(found.attendance).toBeNull()
  })

  it("finds no event for an id nobody has", async () => {
    const found = await findSurveyEvent(randomUUID(), profileId)

    expect(found).toEqual({ event: null, attendance: null })
  })

  describe("for the survey page", () => {
    let surveyWasEnabled: boolean

    beforeEach(async () => {
      surveyWasEnabled = await isSurveyEnabled()
      await setSurveyEnabled({ enabled: true, profileId: undefined })
    })

    afterEach(async () => {
      await setSurveyEnabled({ enabled: surveyWasEnabled, profileId: undefined })
    })

    it("gives the access with the event's title", async () => {
      await createTestEventParticipant(tracker, kysely, {
        event_id: eventId,
        profile_id: profileId,
        attendance_status: "attended",
      })

      const found = await findSurveyAccess(
        eventId,
        profileId,
        new Date("2026-12-11T12:00:00.000Z"),
      )

      expect(found).toEqual({
        access: "allowed",
        eventTitle: "Survey access event",
      })
    })

    it("gives no title for an event nobody has", async () => {
      const found = await findSurveyAccess(randomUUID(), profileId)

      expect(found).toEqual({ access: "not-found", eventTitle: null })
    })
  })
})
