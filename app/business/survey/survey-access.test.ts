import { describe, expect, it } from "vitest"
import { decideSurveyAccess, type SurveyAccessFacts } from "./survey-access"

const ended = new Date("2026-12-10T05:00:00.000Z")
const day = 24 * 60 * 60 * 1000

const facts = (overrides: Partial<SurveyAccessFacts> = {}): SurveyAccessFacts => ({
  surveyEnabled: true,
  isAdmin: false,
  event: {
    time_event_start: "2026-12-09T22:00:00.000Z",
    time_event_end: ended.toISOString(),
  },
  attendance: "attended",
  now: new Date(ended.getTime() + day),
  ...overrides,
})

describe("who may answer an event's survey", () => {
  it("lets in someone who attended, in the days after the event", () => {
    expect(decideSurveyAccess(facts())).toBe("allowed")
  })

  it("turns away someone whose attendance is anything but attended", () => {
    for (const attendance of [
      "pending",
      "not-attended",
      "skipped",
      "withdrew",
      "not-selected",
    ] as const) {
      expect(decideSurveyAccess(facts({ attendance }))).toBe("not-attended")
    }
  })

  it("turns away someone who never took part in the event", () => {
    expect(decideSurveyAccess(facts({ attendance: null }))).toBe("not-attended")
  })

  it("stays open until five days after the event ends", () => {
    const now = new Date(ended.getTime() + 5 * day)

    expect(decideSurveyAccess(facts({ now }))).toBe("allowed")
  })

  it("closes once five days have passed since the event ended", () => {
    const now = new Date(ended.getTime() + 5 * day + 1)

    expect(decideSurveyAccess(facts({ now }))).toBe("closed")
  })

  it("is not open before the event ends", () => {
    const now = new Date(ended.getTime() - 1)

    expect(decideSurveyAccess(facts({ now }))).toBe("not-open")
  })

  it("counts from the start when the event has no end", () => {
    const event = { time_event_start: ended.toISOString(), time_event_end: null }

    expect(decideSurveyAccess(facts({ event }))).toBe("allowed")
    expect(
      decideSurveyAccess(
        facts({ event, now: new Date(ended.getTime() + 5 * day + 1) }),
      ),
    ).toBe("closed")
  })

  it("is not open for an event with no dates", () => {
    const event = { time_event_start: null, time_event_end: null }

    expect(decideSurveyAccess(facts({ event }))).toBe("not-open")
  })

  it("reports an unknown event", () => {
    expect(decideSurveyAccess(facts({ event: null }))).toBe("not-found")
  })

  describe("with the survey switched off", () => {
    it("is not open to participants, even ones who attended", () => {
      expect(decideSurveyAccess(facts({ surveyEnabled: false }))).toBe(
        "not-open",
      )
    })

    it("lets an admin in as a test, whatever the attendance and the dates", () => {
      expect(
        decideSurveyAccess(
          facts({
            surveyEnabled: false,
            isAdmin: true,
            attendance: null,
            now: new Date(ended.getTime() + 30 * day),
          }),
        ),
      ).toBe("test")
    })

    it("still reports an unknown event to an admin", () => {
      expect(
        decideSurveyAccess(
          facts({ surveyEnabled: false, isAdmin: true, event: null }),
        ),
      ).toBe("not-found")
    })
  })

  it("holds an admin to the same rules once the survey is switched on", () => {
    expect(
      decideSurveyAccess(facts({ isAdmin: true, attendance: null })),
    ).toBe("not-attended")
  })
})
