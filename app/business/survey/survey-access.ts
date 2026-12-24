import type { Database } from "~/types/database/database.types"

type AttendanceStatus = Database["public"]["Enums"]["attendance_status_enum"]

// The survey closes on its own this long after the event ends.
export const SURVEY_OPEN_DAYS = 5

const DAY_MS = 24 * 60 * 60 * 1000

export type SurveyAccessFacts = {
  surveyEnabled: boolean
  event: {
    time_event_start: string | null
    time_event_end: string | null
  } | null
  // Null when the person never took part in the event.
  attendance: AttendanceStatus | null
  now: Date
}

export type SurveyAccess =
  | "allowed"
  | "not-found"
  | "not-open"
  | "closed"
  | "not-attended"

/** When the event's survey stops taking answers, or null without dates. */
export function surveyClosesAt(
  event: NonNullable<SurveyAccessFacts["event"]>,
): Date | null {
  const end = event.time_event_end ?? event.time_event_start
  if (!end) return null
  return new Date(new Date(end).getTime() + SURVEY_OPEN_DAYS * DAY_MS)
}

/** The whole days left before the survey closes; zero on the last day. */
export function wholeDaysToAnswer(closesAt: Date, now: Date): number {
  return Math.max(0, Math.floor((closesAt.getTime() - now.getTime()) / DAY_MS))
}

/**
 * The link goes to the event's WhatsApp group, so anybody can open it; who
 * answers is decided here, from the signed-in person.
 */
export function decideSurveyAccess({
  surveyEnabled,
  event,
  attendance,
  now,
}: SurveyAccessFacts): SurveyAccess {
  if (!event) return "not-found"

  if (!surveyEnabled) return "not-open"

  const end = event.time_event_end ?? event.time_event_start
  if (!end) return "not-open"

  const endsAt = new Date(end).getTime()
  if (now.getTime() < endsAt) return "not-open"
  if (now.getTime() > endsAt + SURVEY_OPEN_DAYS * DAY_MS) return "closed"

  if (attendance !== "attended") return "not-attended"

  return "allowed"
}
