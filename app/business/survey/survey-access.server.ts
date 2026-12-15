import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { db } from "~/lib/supabase/db.server"
import {
  decideSurveyAccess,
  type SurveyAccess,
  type SurveyAccessFacts,
} from "./survey-access"

// The types say string, but pg hands timestamps back as Date objects.
const toIso = (value: string | Date | null) =>
  value === null ? null : new Date(value).toISOString()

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
      time_event_start: toIso(row.time_event_start),
      time_event_end: toIso(row.time_event_end),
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
