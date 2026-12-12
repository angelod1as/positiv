import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { sendEmail } from "~/business/email/send-email.server"
import { setSurveyEnabled } from "~/business/settings/app-settings.server"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { SURVEY_LINK_DAYS, sendEventSurvey } from "./send-event-survey.server"

vi.mock("~/business/email/send-email.server", () => ({
  sendEmail: vi.fn(),
}))

// The e-mail's copy comes from the code: no test here reaches Sanity.
vi.mock("~/business/email/survey-invite-mail-copy.server", async () => {
  const { surveyInviteCopyFallback } = await import(
    "~/business/email/survey-invite-mail-copy"
  )
  return { loadSurveyInviteCopy: vi.fn(async () => surveyInviteCopyFallback) }
})

const DAY_MS = 24 * 60 * 60 * 1000

describe("sending the post-event survey", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string
  let adminId: string
  let adminEmail: string

  const recipients = () =>
    vi.mocked(sendEmail).mock.calls.map(([mail]) => mail.to)

  const invitesOf = (profileId: string) =>
    kysely
      .selectFrom("survey_invites")
      .selectAll()
      .where("event_id", "=", eventId)
      .where("profile_id", "=", profileId)
      .execute()

  const person = async (
    name: string,
    participation?: {
      attendance_status: "attended" | "not-attended" | "pending"
      spot_type?: "regular" | "staff"
    },
  ) => {
    const email = `survey-${name}-${randomUUID()}@test.com`
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email,
      social_name: name,
    })
    if (participation) {
      await createTestEventParticipant(tracker, kysely, {
        event_id: eventId,
        profile_id: profile.id,
        ...participation,
      })
    }
    return { id: profile.id, email }
  }

  beforeEach(async () => {
    tracker.clear()
    vi.mocked(sendEmail).mockReset()
    vi.mocked(sendEmail).mockResolvedValue({ success: true, data: undefined, errors: [] })

    const event = await createTestEvent(tracker, kysely, {
      title: "Survey test event",
      emoji: "🎉",
      event_status: "Completed",
    })
    eventId = event.id

    const admin = await person("Admin")
    adminId = admin.id
    adminEmail = admin.email
  })

  afterEach(async () => {
    await setSurveyEnabled({ enabled: false, profileId: undefined })
    // The links were made by the function under test, so the tracker never
    // saw them; the event's cascade would take them, but say so plainly.
    await kysely.deleteFrom("survey_invites").where("event_id", "=", eventId).execute()
    await cleanupAfterTest(tracker, kysely)
  })

  describe("with the survey switch off", () => {
    beforeEach(async () => {
      await setSurveyEnabled({ enabled: false, profileId: undefined })
    })

    it("sends a test only to the admin who asked, and nothing to who attended", async () => {
      const attendee = await person("Bia", { attendance_status: "attended" })

      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result).toEqual({ test: true, sent: 1, failed: 0 })
      expect(recipients()).toEqual([adminEmail])
      expect(await invitesOf(attendee.id)).toEqual([])
      const [invite] = await invitesOf(adminId)
      expect(invite.is_test).toBe(true)
      expect(invite.sent_at).not.toBeNull()
    })

    it("sends the test again on a second click, with the same link and a fresh deadline", async () => {
      await sendEventSurvey({ eventId, requestedBy: adminId })
      const [first] = await invitesOf(adminId)
      await kysely
        .updateTable("survey_invites")
        .set({ expires_at: new Date(Date.now() - DAY_MS).toISOString() })
        .where("id", "=", first.id)
        .execute()

      await sendEventSurvey({ eventId, requestedBy: adminId })

      const [second] = await invitesOf(adminId)
      expect(recipients()).toEqual([adminEmail, adminEmail])
      expect(second.id).toBe(first.id)
      expect(second.token).toBe(first.token)
      expect(new Date(second.expires_at ?? 0).getTime()).toBeGreaterThan(Date.now())
    })

    it("keeps the test's stamp when its e-mail did not go out", async () => {
      vi.mocked(sendEmail).mockResolvedValueOnce({
        success: false,
        errors: [new Error("transport.sendMail error")],
      })

      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result).toEqual({ test: true, sent: 0, failed: 1 })
      const [invite] = await invitesOf(adminId)
      expect(invite.sent_at).not.toBeNull()
    })

    it("e-mails the link to the person's own survey", async () => {
      await sendEventSurvey({ eventId, requestedBy: adminId })

      const [invite] = await invitesOf(adminId)
      const [[mail]] = vi.mocked(sendEmail).mock.calls
      expect(mail.html).toContain(`/pesquisa/${invite.token}`)
      expect(mail.subject).toContain("Survey test event")
    })
  })

  describe("with the survey switch on", () => {
    beforeEach(async () => {
      await setSurveyEnabled({ enabled: true, profileId: undefined })
    })

    it("sends to everyone who attended, staff included, and to no one else", async () => {
      const guest = await person("Bia", { attendance_status: "attended" })
      const staff = await person("Caio", {
        attendance_status: "attended",
        spot_type: "staff",
      })
      await person("Duda", { attendance_status: "not-attended" })
      await person("Eli", { attendance_status: "pending" })

      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result).toEqual({ test: false, sent: 2, failed: 0 })
      expect(recipients().sort()).toEqual([guest.email, staff.email].sort())
      const [invite] = await invitesOf(guest.id)
      expect(invite.is_test).toBe(false)
    })

    it("sends to each person once, however many times the admin clicks", async () => {
      await person("Bia", { attendance_status: "attended" })

      await sendEventSurvey({ eventId, requestedBy: adminId })
      const second = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(second).toEqual({ test: false, sent: 0, failed: 0 })
      expect(recipients()).toHaveLength(1)
    })

    it("sends once when two clicks arrive together", async () => {
      await person("Bia", { attendance_status: "attended" })

      const results = await Promise.all([
        sendEventSurvey({ eventId, requestedBy: adminId }),
        sendEventSurvey({ eventId, requestedBy: adminId }),
      ])

      expect(results.map(({ sent }) => sent).sort()).toEqual([0, 1])
      expect(recipients()).toHaveLength(1)
    })

    it("reaches on the next click someone whose attendance was marked later", async () => {
      const early = await person("Bia", { attendance_status: "attended" })
      await sendEventSurvey({ eventId, requestedBy: adminId })

      const late = await person("Caio", { attendance_status: "attended" })
      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result.sent).toBe(1)
      expect(recipients()).toEqual([early.email, late.email])
    })

    it("closes the link five days after it was sent", async () => {
      const guest = await person("Bia", { attendance_status: "attended" })

      await sendEventSurvey({ eventId, requestedBy: adminId })

      const [invite] = await invitesOf(guest.id)
      const sentAt = new Date(invite.sent_at ?? 0).getTime()
      const expiresAt = new Date(invite.expires_at ?? 0).getTime()
      expect(SURVEY_LINK_DAYS).toBe(5)
      expect(expiresAt - sentAt).toBe(5 * DAY_MS)
      expect(Math.abs(sentAt - Date.now())).toBeLessThan(60_000)
    })

    it("sends the real survey to an admin who attended, test or no test", async () => {
      await setSurveyEnabled({ enabled: false, profileId: undefined })
      await sendEventSurvey({ eventId, requestedBy: adminId })
      await createTestEventParticipant(tracker, kysely, {
        event_id: eventId,
        profile_id: adminId,
        attendance_status: "attended",
      })
      await setSurveyEnabled({ enabled: true, profileId: undefined })

      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result).toEqual({ test: false, sent: 1, failed: 0 })
      const invites = await invitesOf(adminId)
      expect(invites.map(({ is_test }) => is_test).sort()).toEqual([false, true])
    })

    it("tries again on the next click when an e-mail did not go out", async () => {
      const guest = await person("Bia", { attendance_status: "attended" })
      vi.mocked(sendEmail).mockResolvedValueOnce({
        success: false,
        errors: [new Error("transport.sendMail error")],
      })

      const failed = await sendEventSurvey({ eventId, requestedBy: adminId })
      expect(failed).toEqual({ test: false, sent: 0, failed: 1 })
      const [unsent] = await invitesOf(guest.id)
      expect(unsent.sent_at).toBeNull()

      const retried = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(retried).toEqual({ test: false, sent: 1, failed: 0 })
      const [sent] = await invitesOf(guest.id)
      expect(sent.token).toBe(unsent.token)
      expect(sent.sent_at).not.toBeNull()
    })

    it("releases the person for the next click when sending throws", async () => {
      const guest = await person("Bia", { attendance_status: "attended" })
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error("boom"))

      const result = await sendEventSurvey({ eventId, requestedBy: adminId })

      expect(result).toEqual({ test: false, sent: 0, failed: 1 })
      const [invite] = await invitesOf(guest.id)
      expect(invite.sent_at).toBeNull()
      expect(invite.expires_at).toBeNull()
    })
  })
})
