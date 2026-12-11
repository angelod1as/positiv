import { sql } from "kysely"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { createTestProfile } from "~/test/db-test-utils"
import {
  getOnlinePaymentsSwitch,
  getRegistrationLimit,
  isCardPaymentsEnabled,
  isLikertEnabled,
  isLikertRequired,
  isOnlinePaymentsSwitchedOn,
  isSurveyEnabled,
  setCardPaymentsEnabled,
  setLikertEnabled,
  setLikertRequired,
  setOnlinePaymentsEnabled,
  setRegistrationLimit,
  setSurveyEnabled,
} from "./app-settings.server"

const uniqueEmail = () =>
  `test${Date.now()}-${Math.random().toString(36).slice(2, 8)}-admin@example.com`

describe("online payments switch", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({ id: true, online_payments_enabled: false, updated_by: null })
      .onConflict((oc) =>
        oc
          .column("id")
          .doUpdateSet({ online_payments_enabled: false, updated_by: null }),
      )
      .execute()

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("starts switched off", async () => {
    expect(await isOnlinePaymentsSwitchedOn()).toBe(false)
    expect(await getOnlinePaymentsSwitch()).toMatchObject({ switchedOn: false })
  })

  it("is on once an admin switches it on, and records who did", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
      full_name: "Admin Souza",
    })

    await setOnlinePaymentsEnabled({ enabled: true, profileId: admin.id })

    expect(await isOnlinePaymentsSwitchedOn()).toBe(true)
    expect(await getOnlinePaymentsSwitch()).toMatchObject({
      switchedOn: true,
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      updatedByName: "Admin Souza",
    })
  })

  it("is off again once an admin switches it off", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })

    await setOnlinePaymentsEnabled({ enabled: true, profileId: admin.id })
    await setOnlinePaymentsEnabled({ enabled: false, profileId: admin.id })

    expect(await isOnlinePaymentsSwitchedOn()).toBe(false)
  })

  // The row hangs off profiles, so a TRUNCATE ... CASCADE on profiles takes it
  // too. Every page reads this setting; a missing row must not take them down.
  it("reads a missing row as switched off, and switching brings it back", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await kysely.deleteFrom("app_settings").execute()

    expect(await isOnlinePaymentsSwitchedOn()).toBe(false)

    await setOnlinePaymentsEnabled({ enabled: true, profileId: admin.id })

    expect(await isOnlinePaymentsSwitchedOn()).toBe(true)
  })

  // The E2E suite flips the switch through supabase-js as service_role. No
  // other Data API role may read or write it.
  it("is reachable through the Data API by service_role only", async () => {
    // One privilege per check: given a list, has_table_privilege answers true
    // when any one of them is held.
    const { rows } = await sql<{
      role: string
      privilege: string
      granted: boolean
    }>`
      SELECT r.role, p.privilege,
             has_table_privilege(r.role, 'public.app_settings', p.privilege) AS granted
      FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
      CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE']) AS p(privilege)
    `.execute(kysely)

    expect(
      Object.fromEntries(
        rows.map((r) => [`${r.role} ${r.privilege}`, r.granted]),
      ),
    ).toEqual({
      "anon SELECT": false,
      "anon INSERT": false,
      "anon UPDATE": false,
      "authenticated SELECT": false,
      "authenticated INSERT": false,
      "authenticated UPDATE": false,
      "service_role SELECT": true,
      "service_role INSERT": true,
      "service_role UPDATE": true,
    })
  })
})

describe("card payments setting", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({ id: true, card_payments_enabled: false, updated_by: null })
      .onConflict((oc) =>
        oc
          .column("id")
          .doUpdateSet({ card_payments_enabled: false, updated_by: null }),
      )
      .execute()

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("is enabled once an admin switches it on, and off again", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })

    await setCardPaymentsEnabled({ enabled: true, profileId: admin.id })
    expect(await isCardPaymentsEnabled()).toBe(true)

    await setCardPaymentsEnabled({ enabled: false, profileId: admin.id })
    expect(await isCardPaymentsEnabled()).toBe(false)
  })

  it("leaves the online payments switch alone", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await setOnlinePaymentsEnabled({ enabled: true, profileId: admin.id })

    await setCardPaymentsEnabled({ enabled: true, profileId: admin.id })

    expect(await isOnlinePaymentsSwitchedOn()).toBe(true)
    await setOnlinePaymentsEnabled({ enabled: false, profileId: admin.id })
    expect(await isCardPaymentsEnabled()).toBe(true)
  })

  it("reads a missing row as switched off, and switching brings it back", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await kysely.deleteFrom("app_settings").execute()

    expect(await isCardPaymentsEnabled()).toBe(false)

    await setCardPaymentsEnabled({ enabled: true, profileId: admin.id })

    expect(await isCardPaymentsEnabled()).toBe(true)
  })
})

describe("registration limit setting", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({ id: true, registration_limit: 90, updated_by: null })
      .onConflict((oc) =>
        oc
          .column("id")
          .doUpdateSet({ registration_limit: 90, updated_by: null }),
      )
      .execute()

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("starts at 90", async () => {
    expect(await getRegistrationLimit()).toBe(90)
  })

  it("is the value an admin saved, and records who saved it", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
      full_name: "Admin Souza",
    })

    await setRegistrationLimit({ limit: 120, profileId: admin.id })

    expect(await getRegistrationLimit()).toBe(120)
    const row = await kysely
      .selectFrom("app_settings")
      .select("updated_by")
      .executeTakeFirstOrThrow()
    expect(row.updated_by).toBe(admin.id)
  })

  it("leaves the payment switches alone", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await setCardPaymentsEnabled({ enabled: true, profileId: admin.id })

    await setRegistrationLimit({ limit: 50, profileId: admin.id })

    expect(await isCardPaymentsEnabled()).toBe(true)
    await setCardPaymentsEnabled({ enabled: false, profileId: admin.id })
    expect(await getRegistrationLimit()).toBe(50)
  })

  it("reads a missing row as 90, and saving brings it back", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await kysely.deleteFrom("app_settings").execute()

    expect(await getRegistrationLimit()).toBe(90)

    await setRegistrationLimit({ limit: 70, profileId: admin.id })

    expect(await getRegistrationLimit()).toBe(70)
  })

  it("rejects a limit below 1", async () => {
    await expect(
      setRegistrationLimit({ limit: 0, profileId: undefined }),
    ).rejects.toThrow()
    expect(await getRegistrationLimit()).toBe(90)
  })
})

describe("Likert scale switch", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({ id: true, likert_enabled: false, updated_by: null })
      .onConflict((oc) =>
        oc.column("id").doUpdateSet({ likert_enabled: false, updated_by: null }),
      )
      .execute()

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("starts off", async () => {
    await kysely
      .updateTable("app_settings")
      .set({ likert_enabled: sql`DEFAULT` })
      .execute()

    expect(await isLikertEnabled()).toBe(false)
  })

  it("is on once an admin switches it on, and off again", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })

    await setLikertEnabled({ enabled: true, profileId: admin.id })
    expect(await isLikertEnabled()).toBe(true)

    await setLikertEnabled({ enabled: false, profileId: admin.id })
    expect(await isLikertEnabled()).toBe(false)
  })

  it("leaves the payment switches alone", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await setCardPaymentsEnabled({ enabled: true, profileId: admin.id })

    await setLikertEnabled({ enabled: true, profileId: admin.id })

    expect(await isCardPaymentsEnabled()).toBe(true)
    await setCardPaymentsEnabled({ enabled: false, profileId: admin.id })
    expect(await isLikertEnabled()).toBe(true)
  })

  it("reads a missing row as switched off, and switching brings it back", async () => {
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: uniqueEmail(),
    })
    await kysely.deleteFrom("app_settings").execute()

    expect(await isLikertEnabled()).toBe(false)

    await setLikertEnabled({ enabled: true, profileId: admin.id })

    expect(await isLikertEnabled()).toBe(true)
  })
})

describe("Likert scale required switch", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({
        id: true,
        likert_enabled: false,
        likert_required: false,
        updated_by: null,
      })
      .onConflict((oc) =>
        oc.column("id").doUpdateSet({
          likert_enabled: false,
          likert_required: false,
          updated_by: null,
        }),
      )
      .execute()

  const createAdmin = () =>
    createTestProfile(tracker, kysely, { user_id: null, email: uniqueEmail() })

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("starts off", async () => {
    await kysely
      .updateTable("app_settings")
      .set({ likert_required: sql`DEFAULT` })
      .execute()

    expect(await isLikertRequired()).toBe(false)
  })

  it("is on once an admin switches it on, and off again", async () => {
    const admin = await createAdmin()

    await setLikertRequired({ enabled: true, profileId: admin.id })
    expect(await isLikertRequired()).toBe(true)

    await setLikertRequired({ enabled: false, profileId: admin.id })
    expect(await isLikertRequired()).toBe(false)
  })

  it("moves independently of the access switch", async () => {
    const admin = await createAdmin()

    await setLikertEnabled({ enabled: true, profileId: admin.id })
    expect(await isLikertRequired()).toBe(false)

    await setLikertRequired({ enabled: true, profileId: admin.id })
    await setLikertEnabled({ enabled: false, profileId: admin.id })
    expect(await isLikertRequired()).toBe(true)
    expect(await isLikertEnabled()).toBe(false)
  })

  it("reads a missing row as switched off, and switching brings it back", async () => {
    const admin = await createAdmin()
    await kysely.deleteFrom("app_settings").execute()

    expect(await isLikertRequired()).toBe(false)

    await setLikertRequired({ enabled: true, profileId: admin.id })

    expect(await isLikertRequired()).toBe(true)
  })
})

describe("post-event survey switch", () => {
  const { tracker, kysely } = setupIntegrationTest()

  const resetSettings = () =>
    kysely
      .insertInto("app_settings")
      .values({ id: true, survey_enabled: false, updated_by: null })
      .onConflict((oc) =>
        oc.column("id").doUpdateSet({ survey_enabled: false, updated_by: null }),
      )
      .execute()

  const createAdmin = () =>
    createTestProfile(tracker, kysely, { user_id: null, email: uniqueEmail() })

  beforeEach(async () => {
    tracker.clear()
    await resetSettings()
  })

  afterEach(async () => {
    await resetSettings()
    await cleanupAfterTest(tracker, kysely)
  })

  it("starts off", async () => {
    await kysely
      .updateTable("app_settings")
      .set({ survey_enabled: sql`DEFAULT` })
      .execute()

    expect(await isSurveyEnabled()).toBe(false)
  })

  it("is on once an admin switches it on, and off again", async () => {
    const admin = await createAdmin()

    await setSurveyEnabled({ enabled: true, profileId: admin.id })
    expect(await isSurveyEnabled()).toBe(true)

    await setSurveyEnabled({ enabled: false, profileId: admin.id })
    expect(await isSurveyEnabled()).toBe(false)
  })

  it("leaves the Likert switch alone", async () => {
    const admin = await createAdmin()
    await setLikertEnabled({ enabled: false, profileId: admin.id })

    await setSurveyEnabled({ enabled: true, profileId: admin.id })

    expect(await isLikertEnabled()).toBe(false)
  })

  it("reads a missing row as switched off, and switching brings it back", async () => {
    const admin = await createAdmin()
    await kysely.deleteFrom("app_settings").execute()

    expect(await isSurveyEnabled()).toBe(false)

    await setSurveyEnabled({ enabled: true, profileId: admin.id })

    expect(await isSurveyEnabled()).toBe(true)
  })
})
