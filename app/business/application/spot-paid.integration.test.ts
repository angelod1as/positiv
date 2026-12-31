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
import type { ParticipantApplicationStatus } from "~types/database/entities.types"
import {
  updateEventParticipantById,
  updateParticipantVsEvent,
} from "./event-participants.server"

// WEB-187: an admin choosing a staff or social spot marks the application
// paid, in the event table and on the participant's page alike.
describe("choosing a staff or social spot", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const aParticipant = async (
    application_status: ParticipantApplicationStatus,
    spot_type: "regular" | "social" | "staff" = "regular",
  ) => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `spot-paid-${randomUUID()}@example.com`,
      full_name: "Spot Paid",
    })
    const event = await createTestEvent(tracker, kysely, {
      title: "Spot paid event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 86400000).toISOString(),
    })
    return createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status,
      spot_type,
    })
  }

  const statusOf = async (id: string) =>
    (
      await kysely
        .selectFrom("event_participants")
        .select("application_status")
        .where("id", "=", id)
        .executeTakeFirstOrThrow()
    ).application_status

  describe("in the event table", () => {
    it.each(["staff", "social"] as const)(
      "marks the application paid when the spot becomes %s",
      async (spot_type) => {
        const participant = await aParticipant("talking")

        const result = await updateEventParticipantById({
          id: participant.id,
          profile_id: participant.profile_id,
          spot_type,
        })

        expect(result.success).toBe(true)
        expect(await statusOf(participant.id)).toBe("paid")
      },
    )

    it("leaves an application past the payment where it is", async () => {
      const participant = await aParticipant("finalised")

      await updateEventParticipantById({
        id: participant.id,
        profile_id: participant.profile_id,
        spot_type: "social",
      })

      expect(await statusOf(participant.id)).toBe("finalised")
    })

    it("keeps a status sent along with the new spot", async () => {
      const participant = await aParticipant("sent_payment_data")

      await updateEventParticipantById({
        id: participant.id,
        profile_id: participant.profile_id,
        spot_type: "staff",
        application_status: "talking",
      })

      expect(await statusOf(participant.id)).toBe("talking")
    })

    it("leaves the status alone for a regular spot or another field", async () => {
      const regular = await aParticipant("talking", "staff")
      await updateEventParticipantById({
        id: regular.id,
        profile_id: regular.profile_id,
        spot_type: "regular",
      })
      expect(await statusOf(regular.id)).toBe("talking")

      const social = await aParticipant("talking", "social")
      await updateEventParticipantById({
        id: social.id,
        profile_id: social.profile_id,
        notes: "só uma nota",
      })
      expect(await statusOf(social.id)).toBe("talking")
    })
  })

  describe("on the participant's page", () => {
    const save = (
      participant: Awaited<ReturnType<typeof aParticipant>>,
      spot_type: "regular" | "social" | "staff",
      application_status: ParticipantApplicationStatus,
    ) =>
      updateParticipantVsEvent({
        profile_id: participant.profile_id,
        event_id: participant.event_id,
        intent: "participant-vs-event-schema",
        attendance_status: "pending",
        application_status,
        spot_type,
        was_selected_for_rotation: false,
        admin_general_notes: "",
      })

    it("marks the application paid when the spot becomes staff", async () => {
      const participant = await aParticipant("talking")

      const result = await save(participant, "staff", "talking")

      expect(result.success).toBe(true)
      expect(await statusOf(participant.id)).toBe("paid")
    })

    it("keeps the status the admin chose when the spot stays the same", async () => {
      const participant = await aParticipant("paid", "social")

      await save(participant, "social", "talking")

      expect(await statusOf(participant.id)).toBe("talking")
    })

    it("keeps a status the admin changed in the same save as the new spot", async () => {
      const participant = await aParticipant("sent_payment_data")

      await save(participant, "social", "talking")

      expect(await statusOf(participant.id)).toBe("talking")
    })

    it("keeps a status past the payment the admin chose with the new spot", async () => {
      const participant = await aParticipant("talking")

      await save(participant, "social", "sent_rules")

      expect(await statusOf(participant.id)).toBe("sent_rules")
    })
  })
})
