import { describe, expect, it } from "vitest"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { getWillGoToEventParticipants } from "./get-filtered-participants"

const participant = (
  overrides: Partial<ProfileWithExtraData> = {},
): ProfileWithExtraData =>
  ({
    id: "going",
    application_status: "finalised",
    attendance_status: "pending",
    approved_to_attend: "approved",
    did_not_respond: false,
    ...overrides,
  }) as ProfileWithExtraData

describe("getWillGoToEventParticipants", () => {
  it("keeps a finalised, approved participant", () => {
    expect(getWillGoToEventParticipants([participant()]).count).toBe(1)
  })

  it("leaves out someone who did not respond, even if finalised", () => {
    const { participants, count } = getWillGoToEventParticipants([
      participant(),
      participant({ id: "silent", did_not_respond: true }),
    ])

    expect(count).toBe(1)
    expect(participants.map((p) => p.id)).toEqual(["going"])
  })
})
