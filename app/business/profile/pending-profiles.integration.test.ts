import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { createTestProfile } from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import { countPendingProfiles } from "./profiles.server"

describe("countPendingProfiles", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const aProfile = (
    approved_to_attend: "pending" | "approved" | "rejected",
    basic_data_filled = true,
  ) =>
    createTestProfile(tracker, kysely, {
      user_id: null,
      full_name: `Pending count ${approved_to_attend}`,
      email: `pending-${Date.now()}-${Math.random()}@example.com`,
      approved_to_attend,
      basic_data_filled,
    })

  it("counts the complete profiles still waiting for approval", async () => {
    const before = await countPendingProfiles()

    await aProfile("pending")
    await aProfile("pending")
    await aProfile("approved")
    await aProfile("rejected")

    expect(await countPendingProfiles()).toBe(before + 2)
  })

  it("leaves out profiles whose basic data is not filled in", async () => {
    const before = await countPendingProfiles()

    await aProfile("pending", false)

    expect(await countPendingProfiles()).toBe(before)
  })
})
