import {
  decideSurveyAccess,
  type SurveyAccessFacts,
} from "~/business/survey/survey-access"

export type SurveyStanding = "answered" | "open" | "none"

/** A party the person went to: attendance "attended", staff included. */
export type AttendedEvent = {
  eventId: string
  title: string | null
  emoji: string | null
  startsAt: string | null
  staff: boolean
  survey: SurveyStanding
}

export type AttendanceSummary = {
  attended: number
  since: string | null
  surveysAnswered: number
}

/**
 * Answered stays answered for good; otherwise the survey is open only while
 * the person may still send it, by the rule the survey page follows.
 */
export function surveyStanding({
  surveyEnabled,
  event,
  answered,
  now,
}: {
  surveyEnabled: boolean
  event: NonNullable<SurveyAccessFacts["event"]>
  answered: boolean
  now: Date
}): SurveyStanding {
  if (answered) return "answered"
  const access = decideSurveyAccess({
    surveyEnabled,
    event,
    attendance: "attended",
    now,
  })
  return access === "allowed" ? "open" : "none"
}

/** The dashboard's three numbers, or null for someone who never went. */
export function summarizeAttendance(
  events: AttendedEvent[],
): AttendanceSummary | null {
  if (events.length === 0) return null

  const dates = events
    .map((event) => event.startsAt)
    .filter((date): date is string => date !== null)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())

  return {
    attended: events.length,
    since: dates[0] ?? null,
    surveysAnswered: events.filter((event) => event.survey === "answered")
      .length,
  }
}
