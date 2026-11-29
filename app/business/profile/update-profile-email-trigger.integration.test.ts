import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { setupIntegrationTest, cleanupAfterTest } from "~/test/integration-setup"
import {
  cleanupTestAuthUsers,
  createTestAuthUser,
  createTestProfile,
  getTestSupabaseClient,
} from "~/test/db-test-utils"

const OLD_EMAIL = "web89-old@example.com"
const NEW_EMAIL = "web89-new@example.com"

describe("update_profile_email trigger on auth.users", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    await cleanupTestAuthUsers([OLD_EMAIL, NEW_EMAIL])
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
    await cleanupTestAuthUsers([OLD_EMAIL, NEW_EMAIL])
  })

  const profileEmail = async (profileId: string) =>
    (
      await kysely
        .selectFrom("profiles")
        .select("email")
        .where("id", "=", profileId)
        .executeTakeFirstOrThrow()
    ).email

  it("carries a login email change to the profile matched by user_id", async () => {
    const userId = await createTestAuthUser(OLD_EMAIL, "test1234", tracker)
    const profile = await createTestProfile(tracker, kysely, {
      email: OLD_EMAIL,
      user_id: userId,
    })

    const { error } = await getTestSupabaseClient().auth.admin.updateUserById(
      userId,
      { email: NEW_EMAIL, email_confirm: true },
    )

    expect(error).toBeNull()
    expect(await profileEmail(profile.id)).toBe(NEW_EMAIL)
  })

  it("leaves the profile alone when something other than the email changes", async () => {
    const userId = await createTestAuthUser(OLD_EMAIL, "test1234", tracker)
    const profile = await createTestProfile(tracker, kysely, {
      email: OLD_EMAIL,
      user_id: userId,
    })
    await kysely
      .updateTable("profiles")
      .set({ email: "web89-profile-only@example.com" })
      .where("id", "=", profile.id)
      .execute()

    const { error } = await getTestSupabaseClient().auth.admin.updateUserById(
      userId,
      { password: "another-password-123" },
    )

    expect(error).toBeNull()
    expect(await profileEmail(profile.id)).toBe("web89-profile-only@example.com")
  })
})
