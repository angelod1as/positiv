import { describe, expect, it } from "vitest"
import type { Event } from "~types/database/entities.types"
import { formatDateTime } from "./format-date-time"
import { generateGoogleCalendarLink } from "./generate-google-calendar-link"

// "PaPAU Noel" as production stores it: 12h30 to 23h30 in São Paulo, which in
// UTC ends on the next day.
const papauNoel = {
  id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
  title: "PaPAU Noel",
  emoji: "🎅",
  location: "Motel Harmony",
  time_event_start: "2027-12-11 15:30:00+00",
  time_event_end: "2027-12-12 02:30:00+00",
} as Event

const datesOf = (link: string | undefined) =>
  new URL(link ?? "").searchParams.get("dates")

describe("generateGoogleCalendarLink", () => {
  // Google reads `dates` only as YYYYMMDDTHHMMSSZ. The ISO form with dashes
  // and milliseconds landed in people's calendars at the wrong hour.
  it("sends the start and end as UTC in the format Google reads", () => {
    expect(datesOf(generateGoogleCalendarLink(papauNoel))).toBe(
      "20271211T153000Z/20271212T023000Z",
    )
  })

  it("sends the same hours the card shows in São Paulo", () => {
    expect(formatDateTime(papauNoel.time_event_start).time).toBe("12h30")
    expect(formatDateTime(papauNoel.time_event_end).time).toBe("23h30")
  })

  it("keeps a party that ends after midnight in São Paulo on the next day", () => {
    const lateParty = {
      ...papauNoel,
      time_event_start: "2027-03-20 23:00:00+00", // 20h in São Paulo
      time_event_end: "2027-03-21 07:00:00+00", // 4h the next day
    }

    expect(datesOf(generateGoogleCalendarLink(lateParty))).toBe(
      "20270320T230000Z/20270321T070000Z",
    )
  })

  it("names the event with its emoji and title", () => {
    const link = new URL(generateGoogleCalendarLink(papauNoel) ?? "")

    expect(link.searchParams.get("text")).toBe("🎅 PaPAU Noel")
    expect(link.searchParams.get("ctz")).toBe("America/Sao_Paulo")
  })

  it("carries the location the card shows", () => {
    const link = new URL(generateGoogleCalendarLink(papauNoel) ?? "")

    expect(link.searchParams.get("location")).toBe("Motel Harmony")
  })

  it("still builds a link for a party with no location yet", () => {
    const link = new URL(
      generateGoogleCalendarLink({ ...papauNoel, location: null }) ?? "",
    )

    expect(link.searchParams.has("location")).toBe(false)
    expect(link.searchParams.get("dates")).toBe(
      "20271211T153000Z/20271212T023000Z",
    )
  })

  it("builds no link without a start or an end", () => {
    expect(
      generateGoogleCalendarLink({ ...papauNoel, time_event_end: null }),
    ).toBeUndefined()
    expect(
      generateGoogleCalendarLink({ ...papauNoel, time_event_start: null }),
    ).toBeUndefined()
  })
})
