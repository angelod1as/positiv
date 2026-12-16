import { can, PERMISSIONS } from "~/business/auth/permissions"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { db } from "~/lib/supabase/db.server"

type Viewer = { id: string; permissions?: readonly string[] | null }

// Answers are personal opinions: only the admin area reads them, the person
// who sent them included.
const mayRead = (viewer: Viewer | null | undefined) =>
  can(viewer, PERMISSIONS.ADMIN_PANEL)

const displayName = (row: {
  social_name: string | null
  full_name: string | null
}) => row.social_name || row.full_name || ""

export type SurveyRespondent = {
  profileId: string
  name: string
  submittedAt: Date
  discussCount: number
}

export type SurveyOverview = {
  attended: number
  respondents: SurveyRespondent[]
}

export type SurveyResponseAnswer = {
  id: string
  questionText: string
  answerType: SurveyQuestion["answerType"]
  rating: number | null
  choiceLabels: string[] | null
  text: string | null
  comment: string | null
  discuss: boolean
}

export type SurveyResponse = {
  name: string
  submittedAt: Date
  answers: SurveyResponseAnswer[]
}

/** How many attended the event and who answered its survey, for admins. */
export async function getSurveyOverview(
  eventId: string,
  viewer: Viewer | null | undefined,
): Promise<SurveyOverview | null> {
  if (!mayRead(viewer)) return null

  const [attended, respondents] = await Promise.all([
    db
      .selectFrom("event_participants")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("event_id", "=", eventId)
      .where("attendance_status", "=", "attended")
      .executeTakeFirstOrThrow(),
    // Everyone who answered, even if their attendance was changed after:
    // only attendees can answer, and an answer is never hidden.
    db
      .selectFrom("survey_submissions as s")
      .innerJoin("profiles as p", "p.id", "s.profile_id")
      .leftJoin("survey_answers as a", (join) =>
        join.onRef("a.submission_id", "=", "s.id").on("a.discuss", "=", true),
      )
      .select((eb) => [
        "s.profile_id",
        "s.submitted_at",
        "p.social_name",
        "p.full_name",
        eb.fn.count<string>("a.id").as("discuss_count"),
      ])
      .where("s.event_id", "=", eventId)
      .groupBy(["s.id", "p.id"])
      .orderBy("s.submitted_at")
      .orderBy("s.id")
      .execute(),
  ])

  return {
    attended: Number(attended.count),
    respondents: respondents.map((row) => ({
      profileId: row.profile_id,
      name: displayName(row),
      submittedAt: new Date(row.submitted_at),
      discussCount: Number(row.discuss_count),
    })),
  }
}

/** Everything one person answered in an event's survey, for admins. */
export async function getSurveyResponse(
  eventId: string,
  profileId: string,
  viewer: Viewer | null | undefined,
): Promise<SurveyResponse | null> {
  if (!mayRead(viewer)) return null

  const submission = await db
    .selectFrom("survey_submissions as s")
    .innerJoin("profiles as p", "p.id", "s.profile_id")
    .select(["s.id", "s.submitted_at", "p.social_name", "p.full_name"])
    .where("s.event_id", "=", eventId)
    .where("s.profile_id", "=", profileId)
    .executeTakeFirst()

  if (!submission) return null

  const answers = await db
    .selectFrom("survey_answers")
    .select([
      "id",
      "question_text",
      "answer_type",
      "rating",
      "choice_labels",
      "text_answer",
      "comment",
      "discuss",
    ])
    .where("submission_id", "=", submission.id)
    .orderBy("position")
    .execute()

  return {
    name: displayName(submission),
    submittedAt: new Date(submission.submitted_at),
    answers: answers.map((row) => ({
      id: row.id,
      questionText: row.question_text,
      answerType: row.answer_type as SurveyResponseAnswer["answerType"],
      rating: row.rating,
      choiceLabels: row.choice_labels,
      text: row.text_answer,
      comment: row.comment,
      discuss: row.discuss,
    })),
  }
}

/**
 * Marks or unmarks one answer to discuss. Only an answer of this person's
 * submission to this event changes, so a page never reaches another's.
 */
export async function setSurveyAnswerDiscuss(
  {
    eventId,
    profileId,
    answerId,
    discuss,
  }: { eventId: string; profileId: string; answerId: string; discuss: boolean },
  viewer: Viewer | null | undefined,
): Promise<boolean> {
  if (!mayRead(viewer)) return false

  const result = await db
    .updateTable("survey_answers")
    .set({ discuss })
    .where("id", "=", answerId)
    .where("submission_id", "in", (eb) =>
      eb
        .selectFrom("survey_submissions")
        .select("id")
        .where("event_id", "=", eventId)
        .where("profile_id", "=", profileId),
    )
    .executeTakeFirst()

  return Number(result.numUpdatedRows) === 1
}
