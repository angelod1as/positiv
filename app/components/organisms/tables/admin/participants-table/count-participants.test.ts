import { describe, expect, it } from "vitest"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { countParticipants } from "./count-participants"

const participant = (
  overrides: Partial<ProfileWithExtraData> = {},
): ProfileWithExtraData =>
  ({
    application_status: "finalised",
    attendance_status: "attended",
    approved_to_attend: "approved",
    is_veteran: false,
    did_not_respond: false,
    ...overrides,
  }) as ProfileWithExtraData

describe("countParticipants", () => {
  it("counts the applications that did not respond, in any status", () => {
    const { didNotRespond } = countParticipants([
      participant({ did_not_respond: true }),
      participant({
        did_not_respond: true,
        application_status: "talking",
        attendance_status: "pending",
      }),
      participant(),
    ])

    expect(didNotRespond).toBe(2)
  })

  it("counts none when nobody is marked", () => {
    expect(countParticipants([participant()]).didNotRespond).toBe(0)
  })
})
