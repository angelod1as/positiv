import { can, PERMISSIONS } from "~/business/auth/permissions"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { db } from "~/lib/supabase/db.server"

type Viewer = { id: string; permissions?: readonly string[] | null }

// Answers are personal opinions: only the admin area reads everyone's. A
// person reads their own through getOwnSurveyAnswers.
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
}

export type SurveyResultQuestion = {
  key: string
  text: string
  answerType: SurveyQuestion["answerType"]
}

export type SurveyResultAnswer = {
  id: string
  profileId: string
  questionKey: string
  rating: number | null
  choiceLabels: string[] | null
  text: string | null
  comment: string | null
  discuss: boolean
}

export type SurveyResults = {
  attended: number
  respondents: SurveyRespondent[]
  questions: SurveyResultQuestion[]
  answers: SurveyResultAnswer[]
}

/**
 * Everything an event's survey gathered, for admins: how many attended, who
 * answered, the questions and every answer, so the page can lay them out by
 * question, by person or as a table without asking again.
 */
export async function getSurveyResults(
  eventId: string,
  viewer: Viewer | null | undefined,
): Promise<SurveyResults | null> {
  if (!mayRead(viewer)) return null

  const [attended, respondents, answers] = await Promise.all([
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
      .select(["s.profile_id", "s.submitted_at", "p.social_name", "p.full_name"])
      .where("s.event_id", "=", eventId)
      .orderBy("s.submitted_at")
      .orderBy("s.id")
      .execute(),
    db
      .selectFrom("survey_answers as a")
      .innerJoin("survey_submissions as s", "s.id", "a.submission_id")
      .select([
        "a.id",
        "s.profile_id",
        "a.position",
        "a.question_key",
        "a.question_text",
        "a.answer_type",
        "a.rating",
        "a.choice_labels",
        "a.text_answer",
        "a.comment",
        "a.discuss",
      ])
      .where("s.event_id", "=", eventId)
      .orderBy("s.submitted_at")
      .orderBy("s.id")
      .orderBy("a.position")
      .execute(),
  ])

  // A question keeps the place and wording of its latest answer, since the
  // survey may have been edited while people were answering.
  const questions = new Map<
    string,
    SurveyResultQuestion & { position: number }
  >()
  for (const row of answers) {
    questions.set(row.question_key, {
      key: row.question_key,
      text: row.question_text,
      answerType: row.answer_type as SurveyQuestion["answerType"],
      position: row.position,
    })
  }

  return {
    attended: Number(attended.count),
    respondents: respondents.map((row) => ({
      profileId: row.profile_id,
      name: displayName(row),
      submittedAt: new Date(row.submitted_at),
    })),
    questions: [...questions.values()]
      .sort((a, b) => a.position - b.position || a.key.localeCompare(b.key))
      .map(({ key, text, answerType }) => ({ key, text, answerType })),
    answers: answers.map((row) => ({
      id: row.id,
      profileId: row.profile_id,
      questionKey: row.question_key,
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
