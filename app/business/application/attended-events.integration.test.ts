import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  isSurveyEnabled,
  setSurveyEnabled,
} from "~/business/settings/app-settings.server"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { listAttendedEvents } from "./attended-events.server"

describe("listing the parties a person went to", () => {
  const { tracker, kysely } = setupIntegrationTest()

  // Two days after the newest party ends: its survey is still open.
  const now = new Date("2026-12-12T05:00:00.000Z")

  let profileId: string
  let surveyWasEnabled: boolean

  const party = (title: string, start: string, end: string) =>
    createTestEvent(tracker, kysely, {
      title,
      emoji: "🎉",
      event_status: "Completed",
      time_event_start: start,
      time_event_end: end,
    })

  const attend = (
    eventId: string,
    overrides: {
      attendance_status?: "attended" | "not-attended" | "withdrew"
      spot_type?: "regular" | "staff"
      profile_id?: string
    } = {},
  ) =>
    createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profileId,
      attendance_status: "attended",
      ...overrides,
    })

  beforeEach(async () => {
    surveyWasEnabled = await isSurveyEnabled()
    await setSurveyEnabled({ enabled: true, profileId: undefined })

    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `attended-${randomUUID()}@test.com`,
      full_name: "Party Person",
    })
    profileId = profile.id
  })

  afterEach(async () => {
    await setSurveyEnabled({ enabled: surveyWasEnabled, profileId: undefined })
    await cleanupAfterTest(tracker, kysely)
  })

  it("lists the attended parties, newest first, with staff and survey standing", async () => {
    const newest = await party(
      "Newest",
      "2026-12-09T22:00:00.000Z",
      "2026-12-10T05:00:00.000Z",
    )
    const middle = await party(
      "Middle",
      "2026-10-31T22:00:00.000Z",
      "2026-11-01T05:00:00.000Z",
    )
    const oldest = await party(
      "Oldest",
      "2024-03-15T22:00:00.000Z",
      "2024-03-16T05:00:00.000Z",
    )
    await attend(newest.id)
    await attend(middle.id, { spot_type: "staff" })
    await attend(oldest.id)
    await kysely
      .insertInto("survey_submissions")
      .values({ event_id: middle.id, profile_id: profileId })
      .execute()

    expect(await listAttendedEvents(profileId, now)).toEqual([
      {
        eventId: newest.id,
        title: "Newest",
        emoji: "🎉",
        startsAt: "2026-12-09T22:00:00.000Z",
        staff: false,
        survey: "open",
      },
      {
        eventId: middle.id,
        title: "Middle",
        emoji: "🎉",
        startsAt: "2026-10-31T22:00:00.000Z",
        staff: true,
        survey: "answered",
      },
      {
        eventId: oldest.id,
        title: "Oldest",
        emoji: "🎉",
        startsAt: "2024-03-15T22:00:00.000Z",
        staff: false,
        survey: "none",
      },
    ])
  })

  it("leaves out parties the person did not attend", async () => {
    const missed = await party(
      "Missed",
      "2026-11-09T22:00:00.000Z",
      "2026-11-10T05:00:00.000Z",
    )
    const withdrew = await party(
      "Withdrew",
      "2026-10-09T22:00:00.000Z",
      "2026-10-10T05:00:00.000Z",
    )
    await attend(missed.id, { attendance_status: "not-attended" })
    await attend(withdrew.id, { attendance_status: "withdrew" })

    expect(await listAttendedEvents(profileId, now)).toEqual([])
  })

  it("does not list another person's parties or count their answers", async () => {
    const shared = await party(
      "Shared",
      "2026-12-09T22:00:00.000Z",
      "2026-12-10T05:00:00.000Z",
    )
    const other = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `other-${randomUUID()}@test.com`,
      full_name: "Other Person",
    })
    await attend(shared.id, { profile_id: other.id })
    await kysely
      .insertInto("survey_submissions")
      .values({ event_id: shared.id, profile_id: other.id })
      .execute()

    expect(await listAttendedEvents(profileId, now)).toEqual([])

    await attend(shared.id)

    expect(await listAttendedEvents(profileId, now)).toEqual([
      expect.objectContaining({ eventId: shared.id, survey: "open" }),
    ])
  })
})
