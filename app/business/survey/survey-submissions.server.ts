import { postEventSurveyCache } from "~/business/cms/post-event-survey-cache.server"
import type { PostEventSurvey } from "~/business/cms/post-event-survey.schema"
import { isUniqueViolation } from "~/lib/helpers/is-unique-violation"
import { logger } from "~/lib/logger/logger.server"
import { db } from "~/lib/supabase/db.server"
import type { SurveyAccess } from "./survey-access"
import { getSurveyAccess } from "./survey-access.server"
import { checkSurveyAnswers } from "./survey-answers"

export type SaveSurveyResult =
  | { ok: true; id: string }
  | {
      ok: false
      reason:
        | Exclude<SurveyAccess, "allowed">
        | "already-answered"
        | "no-survey"
        | "invalid"
    }

type SaveOptions = {
  loadSurvey?: () => Promise<PostEventSurvey | null>
  now?: Date
}

/** Whether the person already sent their answers for the event. */
export async function hasAnsweredSurvey(
  eventId: string,
  profileId: string,
): Promise<boolean> {
  const row = await db
    .selectFrom("survey_submissions")
    .select("id")
    .where("event_id", "=", eventId)
    .where("profile_id", "=", profileId)
    .executeTakeFirst()

  return row !== undefined
}

/**
 * Stores a person's answers to an event's survey, once. The rules of who may
 * answer are checked again here, not only when the page opens, and the
 * answers are checked against the survey as it is now in Sanity.
 */
export async function saveSurveySubmission(
  viewer: { id: string },
  eventId: string,
  answers: unknown,
  {
    loadSurvey = () => postEventSurveyCache.get(),
    now = new Date(),
  }: SaveOptions = {},
): Promise<SaveSurveyResult> {
  const access = await getSurveyAccess(eventId, viewer.id, now)
  if (access !== "allowed") return { ok: false, reason: access }

  if (await hasAnsweredSurvey(eventId, viewer.id)) {
    return { ok: false, reason: "already-answered" }
  }

  const survey = await loadSurvey().catch((error: unknown) => {
    logger.error("Could not load the post-event survey", { error })
    return null
  })
  if (!survey) return { ok: false, reason: "no-survey" }

  const checked = checkSurveyAnswers(survey.questions, answers)
  if (!checked.ok) {
    logger.warn("Refused survey answers", { eventId, problems: checked.problems })
    return { ok: false, reason: "invalid" }
  }

  try {
    const saved = await db.transaction().execute(async (trx) => {
      const submission = await trx
        .insertInto("survey_submissions")
        .values({ event_id: eventId, profile_id: viewer.id })
        .returning("id")
        .executeTakeFirstOrThrow()

      if (checked.rows.length > 0) {
        await trx
          .insertInto("survey_answers")
          .values(
            checked.rows.map((row) => ({
              submission_id: submission.id,
              position: row.position,
              question_key: row.questionKey,
              question_text: row.questionText,
              answer_type: row.answerType,
              rating: row.rating,
              choice_keys: row.choiceKeys,
              choice_labels: row.choiceLabels,
              text_answer: row.text,
              comment: row.comment,
            })),
          )
          .execute()
      }

      return submission
    })

    return { ok: true, id: saved.id }
  } catch (error) {
    // Two sends at once: the second one loses to the unique index.
    if (isUniqueViolation(error, "survey_submissions_event_id_profile_id_key")) {
      return { ok: false, reason: "already-answered" }
    }
    throw error
  }
}
