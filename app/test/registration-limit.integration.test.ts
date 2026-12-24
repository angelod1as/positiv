import { describe, expect, it, beforeEach, afterEach } from "vitest"
import { sql } from "kysely"
import { setupIntegrationTest, cleanupAfterTest } from "~/test/integration-setup"
import { createTestProfile, createTestEvent } from "~/test/db-test-utils"
import { GENDERS, ORIENTATIONS } from "~/lib/constants/constants"

describe("Registration Limit - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should allow a single user to apply without the trigger blocking the insert", async () => {
    const testId = Date.now()
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Single Application",
      event_status: "Registration Open",
    })

    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Single Test User",
      email: `test${testId}-single@example.com`,
    })

    const result = await kysely
      .insertInto("event_participants")
      .values({
        event_id: event.id,
        profile_id: profile.id,
        is_user_applied: true,
        application_status: "pending",
        attendance_status: "pending",
      })
      .returningAll()
      .executeTakeFirst()

    if (result) {
      tracker.track("event_participants", result.id)
    }
    expect(result).toBeDefined()
    expect(result?.event_id).toBe(event.id)
    expect(result?.profile_id).toBe(profile.id)
  })

  it("should close registrations when 90 participants apply", async () => {
    const testId = Date.now()
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Capacity Test",
      event_status: "Registration Open",
    })

    const profiles = await Promise.all(
      Array.from({ length: 89 }, (_, i) =>
        createTestProfile(tracker, kysely, {
          user_id: null,
          full_name: `Test User ${i + 1}`,
          email: `test${testId}-${i + 1}@example.com`,
        }),
      ),
    )

    for (const profile of profiles) {
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: event.id,
          profile_id: profile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        })
        .execute()
    }

    const eventBefore = await kysely
      .selectFrom("events")
      .select("event_status")
      .where("id", "=", event.id)
      .executeTakeFirstOrThrow()

    expect(eventBefore.event_status).toBe("Registration Open")

    const profile90 = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Test User 90",
      email: `test${testId}-90@example.com`,
    })

    await kysely
      .insertInto("event_participants")
      .values({
        event_id: event.id,
        profile_id: profile90.id,
        is_user_applied: true,
        application_status: "finalised",
        attendance_status: "pending",
      })
      .execute()

    const eventAfter = await kysely
      .selectFrom("events")
      .select("event_status")
      .where("id", "=", event.id)
      .executeTakeFirstOrThrow()

    expect(eventAfter.event_status).toBe("Registration Closed")
  })

  it("should keep registrations open with 89 participants", async () => {
    const testId = Date.now() + 1
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Under Capacity",
      event_status: "Registration Open",
    })

    const profiles = await Promise.all(
      Array.from({ length: 89 }, (_, i) =>
        createTestProfile(tracker, kysely, {
          user_id: null,
          full_name: `Test User ${i + 1}`,
          email: `test${testId}-${i + 1}@example.com`,
        }),
      ),
    )

    for (const profile of profiles) {
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: event.id,
          profile_id: profile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        })
        .execute()
    }

    const eventAfter = await kysely
      .selectFrom("events")
      .select("event_status")
      .where("id", "=", event.id)
      .executeTakeFirstOrThrow()

    expect(eventAfter.event_status).toBe("Registration Open")
  })

  it("should not count rejected participants toward the applied count", async () => {
    const testId = Date.now() + 3
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Rejected Excluded from Count",
      event_status: "Registration Open",
    })

    const regularProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Regular User",
      email: `regular${testId}@example.com`,
    })

    const rejectedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Rejected User",
      email: `rejected${testId}@example.com`,
      approved_to_attend: "rejected",
    })

    await kysely
      .insertInto("event_participants")
      .values([
        {
          event_id: event.id,
          profile_id: regularProfile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        },
        {
          event_id: event.id,
          profile_id: rejectedProfile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        },
      ])
      .execute()

    const result = await sql<{ get_applied_participants_count: string }>`
      SELECT get_applied_participants_count(${event.id}::uuid)
    `.execute(kysely)

    expect(Number(result.rows[0].get_applied_participants_count)).toBe(1)
  })

  it("should not close registrations at 90 when some participants are rejected", async () => {
    const testId = Date.now() + 4
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Rejected Not Counted for Close",
      event_status: "Registration Open",
    })

    const regularProfiles = await Promise.all(
      Array.from({ length: 89 }, (_, i) =>
        createTestProfile(tracker, kysely, {
          user_id: null,
          full_name: `Regular User ${i + 1}`,
          email: `reg${testId}-${i + 1}@example.com`,
        }),
      ),
    )

    for (const profile of regularProfiles) {
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: event.id,
          profile_id: profile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        })
        .execute()
    }

    const rejectedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: "Rejected User for Close Test",
      email: `rej-close${testId}@example.com`,
      approved_to_attend: "rejected",
    })

    await kysely
      .insertInto("event_participants")
      .values({
        event_id: event.id,
        profile_id: rejectedProfile.id,
        is_user_applied: true,
        application_status: "finalised",
        attendance_status: "pending",
      })
      .execute()

    const eventAfter = await kysely
      .selectFrom("events")
      .select("event_status")
      .where("id", "=", event.id)
      .executeTakeFirstOrThrow()

    expect(eventAfter.event_status).toBe("Registration Open")
  })

  it("should not count cancelled applications toward limit", async () => {
    const testId = Date.now() + 2
    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event - Cancelled Applications",
      event_status: "Registration Open",
    })

    const userProfiles = await Promise.all(
      Array.from({ length: 89 }, (_, i) =>
        createTestProfile(tracker, kysely, {
          user_id: null,
          full_name: `User ${i + 1}`,
          email: `user${testId}-${i + 1}@example.com`,
        }),
      ),
    )

    for (const profile of userProfiles) {
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: event.id,
          profile_id: profile.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
        })
        .execute()
    }

    const cancelledProfiles = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        createTestProfile(tracker, kysely, {
          user_id: null,
          full_name: `Cancelled User ${i + 1}`,
          email: `cancelled${testId}-${i + 1}@example.com`,
        }),
      ),
    )

    for (const profile of cancelledProfiles) {
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: event.id,
          profile_id: profile.id,
          is_user_applied: false,
          application_status: "finalised",
          attendance_status: "pending",
        })
        .execute()
    }

    const eventAfter = await kysely
      .selectFrom("events")
      .select("event_status")
      .where("id", "=", event.id)
      .executeTakeFirstOrThrow()

    expect(eventAfter.event_status).toBe("Registration Open")
  })

  describe("configurable limit that leaves cis het men and staff out of the count", () => {
    const CIS_MAN = GENDERS[0]
    const HETERO = ORIENTATIONS[4]
    let originalLimit: number

    beforeEach(async () => {
      const row = await kysely
        .selectFrom("app_settings")
        .select("registration_limit")
        .executeTakeFirstOrThrow()
      originalLimit = row.registration_limit
    })

    afterEach(async () => {
      await setLimit(originalLimit)
    })

    const setLimit = (limit: number) =>
      kysely
        .updateTable("app_settings")
        .set({ registration_limit: limit })
        .where("id", "=", true)
        .execute()

    const statusOf = async (eventId: string) =>
      (
        await kysely
          .selectFrom("events")
          .select("event_status")
          .where("id", "=", eventId)
          .executeTakeFirstOrThrow()
      ).event_status

    const apply = async (
      eventId: string,
      profile: { gender?: string[] | null; orientation?: string[] | null } = {},
      spotType: "regular" | "staff" = "regular",
    ) => {
      const created = await createTestProfile(tracker, kysely, {
        user_id: null,
        full_name: "Limit Test User",
        email: `limit-${crypto.randomUUID()}@example.com`,
        ...profile,
      })
      await kysely
        .insertInto("event_participants")
        .values({
          event_id: eventId,
          profile_id: created.id,
          is_user_applied: true,
          application_status: "finalised",
          attendance_status: "pending",
          spot_type: spotType,
        })
        .execute()
    }

    const openEvent = () =>
      createTestEvent(tracker, kysely, {
        title: "Test Event - Configurable Limit",
        event_status: "Registration Open",
      })

    it("closes registrations at the limit read from the settings", async () => {
      await setLimit(3)
      const event = await openEvent()

      await apply(event.id)
      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Open")

      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("lets cis het men apply without counting them toward the limit", async () => {
      await setLimit(3)
      const event = await openEvent()

      await apply(event.id)
      await apply(event.id)
      for (let i = 0; i < 5; i++) {
        await apply(event.id, { gender: [CIS_MAN], orientation: [HETERO] })
      }
      expect(await statusOf(event.id)).toBe("Registration Open")

      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("lets staff apply without counting them toward the limit", async () => {
      await setLimit(3)
      const event = await openEvent()

      await apply(event.id)
      await apply(event.id)
      for (let i = 0; i < 5; i++) {
        await apply(event.id, {}, "staff")
      }
      expect(await statusOf(event.id)).toBe("Registration Open")

      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("counts a cis man with more than one orientation", async () => {
      await setLimit(3)
      const event = await openEvent()

      await apply(event.id)
      await apply(event.id)
      await apply(event.id, { gender: [CIS_MAN], orientation: [HETERO, "Bi"] })

      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("counts profiles with no gender or orientation filled in", async () => {
      await setLimit(3)
      const event = await openEvent()

      await apply(event.id, { gender: null, orientation: null })
      await apply(event.id, { gender: [CIS_MAN], orientation: [] })
      await apply(event.id, { gender: [], orientation: [HETERO] })

      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("moves the threshold when the setting changes", async () => {
      await setLimit(2)
      const event = await openEvent()
      await apply(event.id)

      await setLimit(3)
      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Open")

      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Closed")
    })

    it("closes registrations when a cancelled application is made again and reaches the limit", async () => {
      await setLimit(2)
      const event = await openEvent()
      const returning = await createTestProfile(tracker, kysely, {
        user_id: null,
        full_name: "Returning User",
        email: `limit-${crypto.randomUUID()}@example.com`,
      })
      const participant = {
        event_id: event.id,
        profile_id: returning.id,
        application_status: "finalised" as const,
        attendance_status: "pending" as const,
      }
      await kysely
        .insertInto("event_participants")
        .values({ ...participant, is_user_applied: true })
        .execute()
      await kysely
        .updateTable("event_participants")
        .set({ is_user_applied: false })
        .where("event_id", "=", event.id)
        .where("profile_id", "=", returning.id)
        .execute()

      // One counted application out of two: still open.
      await apply(event.id)
      expect(await statusOf(event.id)).toBe("Registration Open")

      // The row already exists, so this upsert takes the ON CONFLICT DO UPDATE
      // path (an UPDATE, not an INSERT), as applying again does in the app.
      await kysely
        .insertInto("event_participants")
        .values({ ...participant, is_user_applied: true })
        .onConflict((oc) =>
          oc.columns(["event_id", "profile_id"]).doUpdateSet({
            is_user_applied: true,
          }),
        )
        .execute()
      expect(await statusOf(event.id)).toBe("Registration Closed")
    })
  })
})
