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
    rules_visited_at: null,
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

  it("counts who saw the rules, in any status (WEB-179)", () => {
    const { rulesVisited } = countParticipants([
      participant({ rules_visited_at: "2026-12-30T15:30:00.000Z" }),
      participant({
        rules_visited_at: "2026-12-29T10:00:00.000Z",
        application_status: "talking",
      }),
      participant(),
    ])

    expect(rulesVisited).toBe(2)
  })
})
