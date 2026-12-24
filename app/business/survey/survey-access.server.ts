import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { timestampToIso } from "~/lib/helpers/timestamp-to-iso"
import { db } from "~/lib/supabase/db.server"
import {
  decideSurveyAccess,
  SURVEY_OPEN_DAYS,
  surveyClosesAt,
  type SurveyAccess,
  type SurveyAccessFacts,
} from "./survey-access"

/** The event and how the person stands in it, for deciding survey access. */
export async function findSurveyEvent(
  eventId: string,
  profileId: string,
): Promise<{
  event: (NonNullable<SurveyAccessFacts["event"]> & { title: string | null }) | null
  attendance: SurveyAccessFacts["attendance"]
}> {
  const row = await db
    .selectFrom("events as e")
    .leftJoin("event_participants as p", (join) =>
      join.onRef("p.event_id", "=", "e.id").on("p.profile_id", "=", profileId),
    )
    .select([
      "e.title",
      "e.time_event_start",
      "e.time_event_end",
      "p.attendance_status",
    ])
    .where("e.id", "=", eventId)
    .executeTakeFirst()

  if (!row) return { event: null, attendance: null }

  return {
    event: {
      title: row.title,
      time_event_start: timestampToIso(row.time_event_start),
      time_event_end: timestampToIso(row.time_event_end),
    },
    attendance: row.attendance_status ?? null,
  }
}

/**
 * Whether the person may answer the event's survey now, and if not, why,
 * with the event's title for the page to show.
 */
export async function findSurveyAccess(
  eventId: string,
  profileId: string,
  now: Date = new Date(),
): Promise<{ access: SurveyAccess; eventTitle: string | null }> {
  const [surveyEnabled, { event, attendance }] = await Promise.all([
    isSurveyEnabled(),
    findSurveyEvent(eventId, profileId),
  ])

  return {
    access: decideSurveyAccess({ surveyEnabled, event, attendance, now }),
    eventTitle: event?.title ?? null,
  }
}

/** Whether the person may answer the event's survey now, and if not, why. */
export async function getSurveyAccess(
  eventId: string,
  profileId: string,
  now: Date = new Date(),
): Promise<SurveyAccess> {
  return (await findSurveyAccess(eventId, profileId, now)).access
}

export type OpenSurvey = {
  eventId: string
  title: string | null
  closesAt: string
}

/**
 * The events whose survey the person may answer now and has not answered,
 * most recent first, with when each closes, for the dashboard to point at.
 */
export async function listOpenSurveys(
  profileId: string,
  now: Date = new Date(),
): Promise<OpenSurvey[]> {
  if (!(await isSurveyEnabled())) return []

  const opensSince = new Date(
    now.getTime() - SURVEY_OPEN_DAYS * 24 * 60 * 60 * 1000,
  )

  const rows = await db
    .selectFrom("events as e")
    .innerJoin("event_participants as p", (join) =>
      join.onRef("p.event_id", "=", "e.id").on("p.profile_id", "=", profileId),
    )
    .select([
      "e.id",
      "e.title",
      "e.time_event_start",
      "e.time_event_end",
      "p.attendance_status",
    ])
    .where("p.attendance_status", "=", "attended")
    // The survey window counts from when the party ended, not when it
    // started — unlike the attended-events list, which orders by start.
    .where((eb) =>
      eb.between(
        eb.fn.coalesce("e.time_event_end", "e.time_event_start"),
        opensSince.toISOString(),
        now.toISOString(),
      ),
    )
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("survey_submissions as s")
            .select("s.id")
            .whereRef("s.event_id", "=", "e.id")
            .where("s.profile_id", "=", profileId),
        ),
      ),
    )
    .orderBy(
      (eb) => eb.fn.coalesce("e.time_event_end", "e.time_event_start"),
      "desc",
    )
    .execute()

  // The query narrows; the rule the survey page follows has the last word.
  return rows
    .flatMap((row) => {
      const event = {
        time_event_start: timestampToIso(row.time_event_start),
        time_event_end: timestampToIso(row.time_event_end),
      }
      const closesAt = surveyClosesAt(event)
      const allowed =
        decideSurveyAccess({
          surveyEnabled: true,
          event,
          attendance: row.attendance_status,
          now,
        }) === "allowed"

      return allowed && closesAt
        ? [{ eventId: row.id, title: row.title, closesAt: closesAt.toISOString() }]
        : []
    })
}
