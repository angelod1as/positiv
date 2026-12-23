import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { timestampToIso } from "~/lib/helpers/timestamp-to-iso"
import { db } from "~/lib/supabase/db.server"
import { surveyStanding, type AttendedEvent } from "./attended-events"

/**
 * The parties the person went to — attendance "attended", staff included —
 * newest first, each with where the person stands with its survey.
 */
export async function listAttendedEvents(
  profileId: string,
  now: Date = new Date(),
): Promise<AttendedEvent[]> {
  const [surveyEnabled, rows] = await Promise.all([
    isSurveyEnabled(),
    db
      .selectFrom("events as e")
      .innerJoin("event_participants as p", (join) =>
        join
          .onRef("p.event_id", "=", "e.id")
          .on("p.profile_id", "=", profileId),
      )
      .select((eb) => [
        "e.id",
        "e.title",
        "e.emoji",
        "e.time_event_start",
        "e.time_event_end",
        "p.spot_type",
        eb
          .exists(
            eb
              .selectFrom("survey_submissions as s")
              .select("s.id")
              .whereRef("s.event_id", "=", "e.id")
              .where("s.profile_id", "=", profileId),
          )
          .as("answered"),
      ])
      .where("p.attendance_status", "=", "attended")
      // A list of parties reads by when each started; the survey window
      // counts from when it ended, so survey-access.server.ts orders by end.
      .orderBy(
        (eb) => eb.fn.coalesce("e.time_event_start", "e.time_event_end"),
        (ob) => ob.desc().nullsLast(),
      )
      .orderBy("e.id")
      .execute(),
  ])

  return rows.map((row) => {
    const event = {
      time_event_start: timestampToIso(row.time_event_start),
      time_event_end: timestampToIso(row.time_event_end),
    }
    return {
      eventId: row.id,
      title: row.title,
      emoji: row.emoji,
      startsAt: event.time_event_start ?? event.time_event_end,
      staff: row.spot_type === "staff",
      survey: surveyStanding({
        surveyEnabled,
        event,
        answered: Boolean(row.answered),
        now,
      }),
    }
  })
}
