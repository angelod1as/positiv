import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { z } from "zod"
import type { userContextSchema } from "../auth/auth-schemas"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { applyToEvent } from "./apply-to-event.server"
import { sessionClientThatThrows } from "~/test/session-client-that-throws"

vi.mock("./send-application-mail.server", () => ({
  sendApplicationMail: vi.fn().mockResolvedValue({ emailSent: false }),
}))

const noSupabase = sessionClientThatThrows("applyToEvent")

// WEB-187: staff is in the party without money, so a staff application is
// paid from the start, and a re-apply never walks one past the payment back.
describe("applying as staff", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string
  let profileId: string
  let profileEmail: string

  const answers = () => ({
    eventId,
    applicationDate: new Date(),
    referred: "Administração",
    bond: "Posso ir sozinhe." as const,
  })

  const context = (permissions: string[]) =>
    ({
      supabase: noSupabase,
      supabaseHeaders: new Headers(),
      currentUser: { id: profileId, email: profileEmail },
      currentProfile: {
        id: profileId,
        email: profileEmail,
        full_name: "Staff Person",
        basic_data_filled: true,
        created_at: new Date().toISOString(),
        permissions,
      },
      isProdInDev: false,
      host: "localhost",
    }) as unknown as z.infer<typeof userContextSchema>

  const statusOf = async () =>
    (
      await kysely
        .selectFrom("event_participants")
        .select(["application_status", "spot_type"])
        .where("event_id", "=", eventId)
        .where("profile_id", "=", profileId)
        .executeTakeFirstOrThrow()
    )

  beforeEach(async () => {
    const event = await createTestEvent(tracker, kysely, {
      title: "Staff event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 86400000).toISOString(),
    })
    eventId = event.id

    profileEmail = `staff-${randomUUID()}@test.com`
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: profileEmail,
      full_name: "Staff Person",
    })
    profileId = profile.id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("writes a staff application as paid", async () => {
    const result = await applyToEvent(
      answers(),
      context(["events.apply_as_staff"]),
    )

    expect(result.success).toBe(true)
    expect(await statusOf()).toEqual({
      application_status: "paid",
      spot_type: "staff",
    })
  })

  it("moves a returning staff application to paid", async () => {
    await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profileId,
      is_user_applied: false,
      application_status: "talking",
    })

    await applyToEvent(answers(), context(["events.apply_as_staff"]))

    expect((await statusOf()).application_status).toBe("paid")
  })

  it("leaves a returning staff application past the payment where it is", async () => {
    await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profileId,
      is_user_applied: false,
      application_status: "finalised",
    })

    await applyToEvent(answers(), context(["events.apply_as_staff"]))

    expect((await statusOf()).application_status).toBe("finalised")
  })

  it("leaves everybody else's application status alone", async () => {
    await applyToEvent(answers(), context(["events.apply_direct"]))

    expect(await statusOf()).toEqual({
      application_status: "pending",
      spot_type: "regular",
    })
  })
})
