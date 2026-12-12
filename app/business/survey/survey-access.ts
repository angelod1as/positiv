import type { Database } from "~/types/database/database.types"

type AttendanceStatus = Database["public"]["Enums"]["attendance_status_enum"]

// The survey closes on its own this long after the event ends.
export const SURVEY_OPEN_DAYS = 5

const DAY_MS = 24 * 60 * 60 * 1000

export type SurveyAccessFacts = {
  surveyEnabled: boolean
  isAdmin: boolean
  event: {
    time_event_start: string | null
    time_event_end: string | null
  } | null
  // Null when the person never took part in the event.
  attendance: AttendanceStatus | null
  now: Date
}

/**
 * "test" is an admin trying the survey while it is switched off: any event,
 * any dates, attended or not, and the answers will be marked as a test.
 */
export type SurveyAccess =
  | "allowed"
  | "test"
  | "not-found"
  | "not-open"
  | "closed"
  | "not-attended"

/**
 * The link goes to the event's WhatsApp group, so anybody can open it; who
 * answers is decided here, from the signed-in person.
 */
export function decideSurveyAccess({
  surveyEnabled,
  isAdmin,
  event,
  attendance,
  now,
}: SurveyAccessFacts): SurveyAccess {
  if (!event) return "not-found"

  if (!surveyEnabled) return isAdmin ? "test" : "not-open"

  const end = event.time_event_end ?? event.time_event_start
  if (!end) return "not-open"

  const endsAt = new Date(end).getTime()
  if (now.getTime() < endsAt) return "not-open"
  if (now.getTime() > endsAt + SURVEY_OPEN_DAYS * DAY_MS) return "closed"

  if (attendance !== "attended") return "not-attended"

  return "allowed"
}
