import { describe, expect, it } from "vitest"
import {
  summarizeAttendance,
  surveyStanding,
  type AttendedEvent,
} from "./attended-events"

const ended = "2026-12-10T05:00:00.000Z"
const day = 24 * 60 * 60 * 1000
const afterEnd = (ms: number) => new Date(new Date(ended).getTime() + ms)

const event = (overrides: Partial<AttendedEvent> = {}): AttendedEvent => ({
  eventId: "e1",
  title: "Festa",
  emoji: "🎉",
  startsAt: "2026-12-09T22:00:00.000Z",
  staff: false,
  survey: "none",
  ...overrides,
})

describe("where the person stands with an event's survey", () => {
  const facts = {
    surveyEnabled: true,
    event: { time_event_start: "2026-12-09T22:00:00.000Z", time_event_end: ended },
    answered: false,
    now: afterEnd(day),
  }

  it("is answered once the person sent it, open or not", () => {
    expect(surveyStanding({ ...facts, answered: true })).toBe("answered")
    expect(
      surveyStanding({ ...facts, answered: true, now: afterEnd(30 * day) }),
    ).toBe("answered")
    expect(
      surveyStanding({ ...facts, answered: true, surveyEnabled: false }),
    ).toBe("answered")
  })

  it("is open while the person may still answer it", () => {
    expect(surveyStanding(facts)).toBe("open")
  })

  it("is none once it closed, or while the survey is switched off", () => {
    expect(surveyStanding({ ...facts, now: afterEnd(6 * day) })).toBe("none")
    expect(surveyStanding({ ...facts, surveyEnabled: false })).toBe("none")
  })
})

describe("the summary of the parties a person went to", () => {
  it("counts the parties, the first one's date and the surveys answered", () => {
    expect(
      summarizeAttendance([
        event({ eventId: "c", startsAt: "2026-12-09T22:00:00.000Z", survey: "answered" }),
        event({ eventId: "b", startsAt: "2025-03-01T22:00:00.000Z", survey: "open" }),
        event({ eventId: "a", startsAt: "2024-03-15T22:00:00.000Z", survey: "answered", staff: true }),
      ]),
    ).toEqual({
      attended: 3,
      since: "2024-03-15T22:00:00.000Z",
      surveysAnswered: 2,
    })
  })

  it("skips a party with no date when finding the first one", () => {
    expect(
      summarizeAttendance([
        event({ startsAt: null }),
        event({ startsAt: "2025-01-01T22:00:00.000Z" }),
      ])?.since,
    ).toBe("2025-01-01T22:00:00.000Z")
  })

  it("is null for someone who never went to a party", () => {
    expect(summarizeAttendance([])).toBeNull()
  })
})
