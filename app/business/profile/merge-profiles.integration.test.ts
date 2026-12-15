import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { sql } from "kysely"
import {
  createTestAuthUser,
  createTestEvent,
  createTestEventInvite,
  createTestEventParticipant,
  createTestPayment,
  createTestProfile,
} from "~/test/db-test-utils"
import { cleanupAfterTest, setupIntegrationTest } from "~/test/integration-setup"

interface MergeReport {
  source_profile_id: string
  target_profile_id: string
  dry_run: boolean
  moved: {
    event_participants: number
    event_invites: number
    event_invites_dropped: number
    likert_submissions: number
    survey_submissions: number
    payments_created_by: number
    app_settings_updated_by: number
    newsletter_subscription: "moved" | "kept_target" | "none"
    email_consents: "moved" | "kept_target"
  }
  filled_fields: string[]
  removed_listmonk_subscriber_id: number | null
}

describe("merge_profiles - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()
  const testId = Date.now()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    const profileIds = tracker
      .getTrackedData()
      .filter(({ table }) => table === "profiles")
      .map(({ id }) => id)
    if (profileIds.length > 0) {
      await kysely
        .deleteFrom("profile_merges")
        .where("target_profile_id", "in", profileIds)
        .execute()
      await kysely
        .deleteFrom("likert_submissions")
        .where("profile_id", "in", profileIds)
        .execute()
    }
    await cleanupAfterTest(tracker, kysely)
  })

  async function merge(sourceId: string, targetId: string, dryRun = false) {
    const { rows } = await sql<{ report: MergeReport }>`
      SELECT public.merge_profiles(${sourceId}::uuid, ${targetId}::uuid, ${dryRun}) AS report
    `.execute(kysely)
    return rows[0].report
  }

  async function createPair(suffix: string) {
    const source = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-old-${suffix}-${testId}@example.com`,
    })
    const target = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-new-${suffix}-${testId}@example.com`,
    })
    return { source, target }
  }

  async function createEvent(title: string) {
    return createTestEvent(tracker, kysely, {
      title: `${title} ${testId}`,
      event_status: "Registration Open",
    })
  }

  it("moves the source's participations, payments, invites and Likert answers to the target and deletes the source", async () => {
    const { source, target } = await createPair("moves")
    const oldEvent = await createEvent("Old event")
    const newEvent = await createEvent("New event")
    const invitedEvent = await createEvent("Invited event")
    const oldParticipation = await createTestEventParticipant(tracker, kysely, {
      profile_id: source.id,
      event_id: oldEvent.id,
    })
    await createTestEventParticipant(tracker, kysely, {
      profile_id: target.id,
      event_id: newEvent.id,
    })
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: oldParticipation.id,
    })
    await createTestEventInvite(tracker, kysely, {
      profile_id: source.id,
      event_id: invitedEvent.id,
      token: randomUUID(),
    })
    await kysely
      .insertInto("likert_submissions")
      .values({ profile_id: source.id, been_to: [] })
      .execute()
    await kysely
      .insertInto("survey_submissions")
      .values({ profile_id: source.id, event_id: oldEvent.id })
      .execute()

    const report = await merge(source.id, target.id)

    expect(report.moved).toMatchObject({
      event_participants: 1,
      event_invites: 1,
      likert_submissions: 1,
      survey_submissions: 1,
    })
    const participations = await kysely
      .selectFrom("event_participants")
      .select("event_id")
      .where("profile_id", "=", target.id)
      .execute()
    expect(participations.map(({ event_id }) => event_id).sort()).toEqual(
      [oldEvent.id, newEvent.id].sort()
    )
    const movedPayment = await kysely
      .selectFrom("payments")
      .innerJoin("event_participants", "event_participants.id", "payments.event_participant_id")
      .select("event_participants.profile_id")
      .where("payments.id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(movedPayment.profile_id).toBe(target.id)
    const invite = await kysely
      .selectFrom("event_invites")
      .select("profile_id")
      .where("event_id", "=", invitedEvent.id)
      .executeTakeFirstOrThrow()
    expect(invite.profile_id).toBe(target.id)
    const likert = await kysely
      .selectFrom("likert_submissions")
      .select("profile_id")
      .where("profile_id", "in", [source.id, target.id])
      .execute()
    expect(likert).toEqual([{ profile_id: target.id }])
    const surveys = await kysely
      .selectFrom("survey_submissions")
      .select("profile_id")
      .where("event_id", "=", oldEvent.id)
      .execute()
    expect(surveys).toEqual([{ profile_id: target.id }])
    const remaining = await kysely
      .selectFrom("profiles")
      .select("id")
      .where("id", "=", source.id)
      .executeTakeFirst()
    expect(remaining).toBeUndefined()
  })

  it("fills only the target's empty fields, keeps the earliest veteran date, and leaves the target's values otherwise", async () => {
    const source = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-old-fields-${testId}@example.com`,
      social_name: "Old social name",
      pronouns: ["ela"],
      cpf: "12345678909",
      where_lives: "Old city",
      is_veteran: true,
      became_veteran_date: "2023-08-26T20:00:00Z",
    })
    const target = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-new-fields-${testId}@example.com`,
      social_name: "New social name",
      pronouns: [],
      where_lives: null,
      is_veteran: true,
      became_veteran_date: "2025-11-15T15:30:00Z",
    })

    const report = await merge(source.id, target.id)

    const merged = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", target.id)
      .executeTakeFirstOrThrow()
    expect(merged.email).toBe(target.email)
    expect(merged.social_name).toBe("New social name")
    expect(merged.pronouns).toEqual(["ela"])
    expect(merged.cpf).toBe("12345678909")
    expect(merged.where_lives).toBe("Old city")
    expect(merged.is_veteran).toBe(true)
    expect(new Date(merged.became_veteran_date ?? "").toISOString()).toBe(
      "2023-08-26T20:00:00.000Z"
    )
    expect(report.filled_fields.sort()).toEqual(
      ["became_veteran_date", "cpf", "pronouns", "where_lives"].sort()
    )
  })

  it("keeps the target's newsletter subscription and consents and reports the source's Listmonk subscriber for removal", async () => {
    const { source, target } = await createPair("newsletter")
    await kysely
      .insertInto("newsletter_subscriptions")
      .values([
        { profile_id: source.id, listmonk_subscriber_id: 900000 + (testId % 99999), consent_given: true },
        { profile_id: target.id, listmonk_subscriber_id: 800000 + (testId % 99999), consent_given: true },
      ])
      .execute()
    const targetConsents = await kysely
      .selectFrom("email_consents")
      .select("access_token")
      .where("profile_id", "=", target.id)
      .executeTakeFirstOrThrow()

    const report = await merge(source.id, target.id)

    expect(report.moved.newsletter_subscription).toBe("kept_target")
    expect(report.moved.email_consents).toBe("kept_target")
    expect(report.removed_listmonk_subscriber_id).toBe(900000 + (testId % 99999))
    const subscriptions = await kysely
      .selectFrom("newsletter_subscriptions")
      .select(["profile_id", "listmonk_subscriber_id"])
      .where("profile_id", "in", [source.id, target.id])
      .execute()
    expect(subscriptions).toEqual([
      { profile_id: target.id, listmonk_subscriber_id: 800000 + (testId % 99999) },
    ])
    const consents = await kysely
      .selectFrom("email_consents")
      .select(["profile_id", "access_token"])
      .where("profile_id", "in", [source.id, target.id])
      .execute()
    expect(consents).toEqual([
      { profile_id: target.id, access_token: targetConsents.access_token },
    ])
  })

  it("moves the source's newsletter subscription when the target has none", async () => {
    const { source, target } = await createPair("newsletter-move")
    await kysely
      .insertInto("newsletter_subscriptions")
      .values({ profile_id: source.id, listmonk_subscriber_id: 700000 + (testId % 99999), consent_given: true })
      .execute()

    const report = await merge(source.id, target.id)

    expect(report.moved.newsletter_subscription).toBe("moved")
    expect(report.removed_listmonk_subscriber_id).toBeNull()
    const subscription = await kysely
      .selectFrom("newsletter_subscriptions")
      .select("listmonk_subscriber_id")
      .where("profile_id", "=", target.id)
      .executeTakeFirstOrThrow()
    expect(subscription.listmonk_subscriber_id).toBe(700000 + (testId % 99999))
  })

  it("drops the source's invite to an event the target is already invited to", async () => {
    const { source, target } = await createPair("invites")
    const event = await createEvent("Shared invite")
    await createTestEventInvite(tracker, kysely, {
      profile_id: source.id,
      event_id: event.id,
      token: randomUUID(),
    })
    const targetInvite = await createTestEventInvite(tracker, kysely, {
      profile_id: target.id,
      event_id: event.id,
      token: randomUUID(),
    })

    const report = await merge(source.id, target.id)

    expect(report.moved.event_invites).toBe(0)
    expect(report.moved.event_invites_dropped).toBe(1)
    const invites = await kysely
      .selectFrom("event_invites")
      .select("id")
      .where("event_id", "=", event.id)
      .execute()
    expect(invites).toEqual([{ id: targetInvite.id }])
  })

  it("points the payments the source registered at the target", async () => {
    const { source, target } = await createPair("created-by")
    const event = await createEvent("Created by")
    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: target.id,
      event_id: event.id,
    })
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participant.id,
      created_by: source.id,
    })

    const report = await merge(source.id, target.id)

    expect(report.moved.payments_created_by).toBe(1)
    const row = await kysely
      .selectFrom("payments")
      .select("created_by")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(row.created_by).toBe(target.id)
  })

  it("refuses when both profiles took part in the same event, and changes nothing", async () => {
    const { source, target } = await createPair("same-event")
    const event = await createEvent("Same event")
    await createTestEventParticipant(tracker, kysely, { profile_id: source.id, event_id: event.id })
    await createTestEventParticipant(tracker, kysely, { profile_id: target.id, event_id: event.id })

    await expect(merge(source.id, target.id)).rejects.toThrow(/same event/)

    const stillThere = await kysely
      .selectFrom("profiles")
      .select("id")
      .where("id", "=", source.id)
      .executeTakeFirst()
    expect(stillThere?.id).toBe(source.id)
  })

  it("refuses when both profiles answered the same event's survey, and changes nothing", async () => {
    const { source, target } = await createPair("same-survey")
    const event = await createEvent("Same survey")
    await kysely
      .insertInto("survey_submissions")
      .values([
        { profile_id: source.id, event_id: event.id },
        { profile_id: target.id, event_id: event.id },
      ])
      .execute()

    await expect(merge(source.id, target.id)).rejects.toThrow(/same event's survey/)

    const stillThere = await kysely
      .selectFrom("profiles")
      .select("id")
      .where("id", "=", source.id)
      .executeTakeFirst()
    expect(stillThere?.id).toBe(source.id)
  })

  it("refuses to merge away a profile that has a login", async () => {
    const email = `test-merge-login-${testId}@example.com`
    const userId = await createTestAuthUser(email, "test1234", tracker)
    const source = await createTestProfile(tracker, kysely, { email, user_id: userId })
    const target = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-login-target-${testId}@example.com`,
    })

    await expect(merge(source.id, target.id)).rejects.toThrow(/has a login/)
  })

  it("refuses to merge a profile into itself", async () => {
    const { source } = await createPair("self")

    await expect(merge(source.id, source.id)).rejects.toThrow(/itself/)
  })

  it("on a dry run reports the merge and changes nothing", async () => {
    const { source, target } = await createPair("dry-run")
    const event = await createEvent("Dry run")
    await createTestEventParticipant(tracker, kysely, { profile_id: source.id, event_id: event.id })

    const report = await merge(source.id, target.id, true)

    expect(report.dry_run).toBe(true)
    expect(report.moved.event_participants).toBe(1)
    const participant = await kysely
      .selectFrom("event_participants")
      .select("profile_id")
      .where("event_id", "=", event.id)
      .executeTakeFirstOrThrow()
    expect(participant.profile_id).toBe(source.id)
    const merges = await kysely
      .selectFrom("profile_merges")
      .select("id")
      .where("target_profile_id", "=", target.id)
      .execute()
    expect(merges).toEqual([])
  })

  it("records the merge with the report and a backup of every row it changed", async () => {
    const { source, target } = await createPair("log")
    const event = await createEvent("Log")
    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: source.id,
      event_id: event.id,
    })

    const report = await merge(source.id, target.id)

    const logged = await kysely
      .selectFrom("profile_merges")
      .selectAll()
      .where("target_profile_id", "=", target.id)
      .executeTakeFirstOrThrow()
    expect(logged.source_profile_id).toBe(source.id)
    expect(logged.report).toEqual(report)
    const backup = logged.backup as {
      source_profile: { id: string; email: string }
      target_profile: { id: string }
      event_participant_ids: string[]
    }
    expect(backup.source_profile).toMatchObject({ id: source.id, email: source.email })
    expect(backup.target_profile.id).toBe(target.id)
    expect(backup.event_participant_ids).toEqual([participant.id])
  })

  it("refuses a profile that does not exist", async () => {
    const { target } = await createPair("missing")

    await expect(merge(randomUUID(), target.id)).rejects.toThrow(/not found/)
    await expect(merge(target.id, randomUUID())).rejects.toThrow(/not found/)
  })

  it("handles every table that references profiles", async () => {
    const { rows } = await sql<{ reference: string }>`
      SELECT c.conrelid::regclass::text || '.' || a.attname AS reference
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
       WHERE c.contype = 'f' AND c.confrelid = 'public.profiles'::regclass
       ORDER BY 1
    `.execute(kysely)

    expect(rows.map(({ reference }) => reference)).toEqual([
      "app_settings.updated_by",
      "email_consents.profile_id",
      "event_invites.profile_id",
      "event_participants.profile_id",
      "likert_submissions.profile_id",
      "newsletter_subscriptions.profile_id",
      "payments.created_by",
      "survey_submissions.profile_id",
    ])
  })

  it("is undone by the runbook's SQL, row for row", async () => {
    const source = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-old-undo-${testId}@example.com`,
      cpf: "52998224725",
      is_veteran: true,
      became_veteran_date: "2023-08-26T20:00:00Z",
    })
    const target = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-merge-new-undo-${testId}@example.com`,
      is_veteran: true,
      became_veteran_date: "2025-11-15T15:30:00Z",
    })
    const event = await createEvent("Undo")
    const sharedInviteEvent = await createEvent("Undo shared invite")
    await createTestEventParticipant(tracker, kysely, { profile_id: source.id, event_id: event.id })
    await kysely
      .insertInto("survey_submissions")
      .values({ profile_id: source.id, event_id: event.id })
      .execute()
    await createTestEventInvite(tracker, kysely, {
      profile_id: source.id,
      event_id: sharedInviteEvent.id,
      token: randomUUID(),
    })
    await createTestEventInvite(tracker, kysely, {
      profile_id: target.id,
      event_id: sharedInviteEvent.id,
      token: randomUUID(),
    })
    await kysely
      .insertInto("newsletter_subscriptions")
      .values([
        { profile_id: source.id, listmonk_subscriber_id: 600000 + (testId % 99999), consent_given: true },
        { profile_id: target.id, listmonk_subscriber_id: 500000 + (testId % 99999), consent_given: true },
      ])
      .execute()

    const snapshot = async () => {
      const ids = [source.id, target.id]
      return {
        profiles: await kysely.selectFrom("profiles").selectAll().where("id", "in", ids).orderBy("id").execute(),
        participants: await kysely.selectFrom("event_participants").select(["id", "profile_id"]).where("profile_id", "in", ids).orderBy("id").execute(),
        invites: await kysely.selectFrom("event_invites").selectAll().where("profile_id", "in", ids).orderBy("id").execute(),
        subscriptions: await kysely.selectFrom("newsletter_subscriptions").selectAll().where("profile_id", "in", ids).orderBy("id").execute(),
        consents: await kysely.selectFrom("email_consents").selectAll().where("profile_id", "in", ids).orderBy("profile_id").execute(),
        surveys: await kysely.selectFrom("survey_submissions").selectAll().where("profile_id", "in", ids).orderBy("id").execute(),
      }
    }
    const before = await snapshot()

    await merge(source.id, target.id)
    const { id: mergeId } = await kysely
      .selectFrom("profile_merges")
      .select("id")
      .where("source_profile_id", "=", source.id)
      .executeTakeFirstOrThrow()

    const runbook = readFileSync("docs/profile-merge-runbook.md", "utf8")
    const undo = runbook.match(/^BEGIN;$[\s\S]*?^COMMIT;$/m)?.[0]
    expect(undo).toBeDefined()
    await sql.raw((undo ?? "").replaceAll(":'merge'", `'${mergeId}'`)).execute(kysely)

    expect(await snapshot()).toEqual(before)
  })

  it("is reachable only by the database owner", async () => {
    const { rows } = await sql<{
      anon: boolean
      authenticated: boolean
      service_role: boolean
    }>`
      SELECT has_function_privilege('anon', 'public.merge_profiles(uuid, uuid, boolean)', 'EXECUTE') AS anon,
             has_function_privilege('authenticated', 'public.merge_profiles(uuid, uuid, boolean)', 'EXECUTE') AS authenticated,
             has_function_privilege('service_role', 'public.merge_profiles(uuid, uuid, boolean)', 'EXECUTE') AS service_role
    `.execute(kysely)
    expect(rows[0]).toEqual({ anon: false, authenticated: false, service_role: false })

    const { rows: tableRows } = await sql<{ granted: boolean; rls: boolean }>`
      SELECT (has_table_privilege('anon', 'public.profile_merges', 'SELECT')
              OR has_table_privilege('authenticated', 'public.profile_merges', 'SELECT')
              OR has_table_privilege('service_role', 'public.profile_merges', 'SELECT')) AS granted,
             (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profile_merges'::regclass) AS rls
    `.execute(kysely)
    expect(tableRows[0]).toEqual({ granted: false, rls: true })
  })
})
