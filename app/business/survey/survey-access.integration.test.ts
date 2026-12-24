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
import {
  findSurveyAccess,
  findSurveyEvent,
  listOpenSurveys,
} from "./survey-access.server"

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

  describe("for the dashboard", () => {
    const now = new Date("2026-12-11T12:00:00.000Z")
    let surveyWasEnabled: boolean

    const attend = (
      attendance_status: "attended" | "not-attended" = "attended",
      event_id = eventId,
    ) =>
      createTestEventParticipant(tracker, kysely, {
        event_id,
        profile_id: profileId,
        attendance_status,
      })

    const anEventEnding = (time_event_end: string, title: string) =>
      createTestEvent(tracker, kysely, {
        title,
        event_status: "Completed",
        time_event_start: "2026-11-01T22:00:00.000Z",
        time_event_end,
      })

    beforeEach(async () => {
      surveyWasEnabled = await isSurveyEnabled()
      await setSurveyEnabled({ enabled: true, profileId: undefined })
    })

    afterEach(async () => {
      await setSurveyEnabled({ enabled: surveyWasEnabled, profileId: undefined })
    })

    it("lists the survey of an event the person attended, while it is open, with when it closes", async () => {
      await attend()

      expect(await listOpenSurveys(profileId, now)).toEqual([
        {
          eventId,
          title: "Survey access event",
          closesAt: "2026-12-15T05:00:00.000Z",
        },
      ])
    })

    it("lists nothing with the survey switched off", async () => {
      await attend()
      await setSurveyEnabled({ enabled: false, profileId: undefined })

      expect(await listOpenSurveys(profileId, now)).toEqual([])
    })

    it("leaves out an event the person did not attend", async () => {
      await attend("not-attended")

      expect(await listOpenSurveys(profileId, now)).toEqual([])
    })

    it("leaves out an event whose survey the person already answered", async () => {
      await attend()
      await kysely
        .insertInto("survey_submissions")
        .values({ event_id: eventId, profile_id: profileId })
        .execute()

      expect(await listOpenSurveys(profileId, now)).toEqual([])
    })

    it("leaves out an event that has not ended or whose survey closed", async () => {
      const running = await anEventEnding("2026-12-11T13:00:00.000Z", "Running")
      const closed = await anEventEnding("2026-12-06T11:00:00.000Z", "Closed")
      await attend("attended", running.id)
      await attend("attended", closed.id)

      expect(await listOpenSurveys(profileId, now)).toEqual([])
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

      expect(await listOpenSurveys(profileId, now)).toEqual([])
    })

    it("lists the most recent event first", async () => {
      const earlier = await anEventEnding("2026-12-08T05:00:00.000Z", "Earlier")
      await attend("attended", earlier.id)
      await attend()

      expect(await listOpenSurveys(profileId, now)).toEqual([
        expect.objectContaining({ eventId }),
        expect.objectContaining({ eventId: earlier.id, title: "Earlier" }),
      ])
    })
  })
})
