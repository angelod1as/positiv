import type { Event } from "~types/database/entities.types"
import { participantCopy } from "~/copy/participant"
import { POSITIV_URL } from "../constants/constants"

// Google reads `dates` only as UTC in YYYYMMDDTHHMMSSZ; an ISO string with
// dashes and milliseconds put the party at the wrong hour.
const toGoogleDate = (timestamp: string) =>
  new Date(timestamp).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")

export const generateGoogleCalendarLink = (event: Event) => {
  const { time_event_start, time_event_end, location, title, emoji } = event
  if (!time_event_start || !time_event_end || !title) return

  const startTime = toGoogleDate(time_event_start)
  const endTime = toGoogleDate(time_event_end)

  const root = new URL("https://calendar.google.com/calendar/render")
  root.searchParams.set("action", "TEMPLATE")
  root.searchParams.set("text", `${emoji} ${title}`)
  root.searchParams.set("dates", `${startTime}/${endTime}`)
  if (location) root.searchParams.set("location", location)
  root.searchParams.set("details", participantCopy.calendar.googleDetails)
  root.searchParams.set("rprop", POSITIV_URL)
  root.searchParams.set("ctz", "America/Sao_Paulo")

  return root.toString()
}
