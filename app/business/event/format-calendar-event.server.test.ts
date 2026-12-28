import { describe, expect, it } from "vitest"
import type { Event } from "~types/database/entities.types"
import { formatCalendarEvent } from "./format-calendar-event.server"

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

const icsOf = async (event: Event) =>
  (await formatCalendarEvent(event))?.toString() ?? ""

describe("formatCalendarEvent", () => {
  // A TZID with no VTIMEZONE block beside it left each calendar app to guess
  // the offset, and some put the party at the wrong hour. UTC needs no guess.
  it("writes the start and end in UTC", async () => {
    const ics = await icsOf(papauNoel)

    expect(ics).toContain("DTSTART:20271211T153000Z")
    expect(ics).toContain("DTEND:20271212T023000Z")
    expect(ics).not.toContain("TZID=")
  })

  it("keeps a party that ends after midnight in São Paulo on the next day", async () => {
    const ics = await icsOf({
      ...papauNoel,
      time_event_start: "2027-03-20 23:00:00+00", // 20h in São Paulo
      time_event_end: "2027-03-21 07:00:00+00", // 4h the next day
    })

    expect(ics).toContain("DTSTART:20270320T230000Z")
    expect(ics).toContain("DTEND:20270321T070000Z")
  })

  it("names the event with its emoji and title and carries the location", async () => {
    const ics = await icsOf(papauNoel)

    expect(ics).toContain("SUMMARY:🎅 PaPAU Noel")
    expect(ics).toContain("LOCATION:Motel Harmony")
  })

  it("still builds a calendar for a party with no location yet", async () => {
    const ics = await icsOf({ ...papauNoel, location: null })

    expect(ics).toContain("DTSTART:20271211T153000Z")
    expect(ics).not.toContain("LOCATION")
  })

  it("builds no calendar without a start or an end", async () => {
    expect(
      await formatCalendarEvent({ ...papauNoel, time_event_end: null }),
    ).toBeUndefined()
  })
})
