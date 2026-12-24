import { describe, expect, it } from "vitest"
import {
  decideSurveyAccess,
  surveyClosesAt,
  wholeDaysToAnswer,
  type SurveyAccessFacts,
} from "./survey-access"

const ended = new Date("2026-12-10T05:00:00.000Z")
const day = 24 * 60 * 60 * 1000

const facts = (overrides: Partial<SurveyAccessFacts> = {}): SurveyAccessFacts => ({
  surveyEnabled: true,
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

  it("is open to nobody while the survey is switched off, not even admins", () => {
    expect(decideSurveyAccess(facts({ surveyEnabled: false }))).toBe(
      "not-open",
    )
  })

  it("still reports an unknown event while the survey is switched off", () => {
    expect(
      decideSurveyAccess(facts({ surveyEnabled: false, event: null })),
    ).toBe("not-found")
  })
})

describe("when an event's survey closes", () => {
  it("closes five days after the event ends", () => {
    expect(
      surveyClosesAt({
        time_event_start: "2026-12-09T22:00:00.000Z",
        time_event_end: ended.toISOString(),
      }),
    ).toEqual(new Date(ended.getTime() + 5 * day))
  })

  it("counts from the start for an event with no end", () => {
    expect(
      surveyClosesAt({
        time_event_start: ended.toISOString(),
        time_event_end: null,
      }),
    ).toEqual(new Date(ended.getTime() + 5 * day))
  })

  it("has no close for an event with no dates", () => {
    expect(
      surveyClosesAt({ time_event_start: null, time_event_end: null }),
    ).toBeNull()
  })
})

describe("how many whole days are left to answer", () => {
  const closesAt = new Date(ended.getTime() + 5 * day)

  it("counts the whole days before the survey closes", () => {
    expect(wholeDaysToAnswer(closesAt, new Date(ended.getTime() + day))).toBe(4)
    expect(
      wholeDaysToAnswer(closesAt, new Date(ended.getTime() + day + 1)),
    ).toBe(3)
  })

  it("is zero on the last day", () => {
    expect(
      wholeDaysToAnswer(closesAt, new Date(closesAt.getTime() - 60_000)),
    ).toBe(0)
  })

  it("never goes below zero", () => {
    expect(
      wholeDaysToAnswer(closesAt, new Date(closesAt.getTime() + day)),
    ).toBe(0)
  })
})
