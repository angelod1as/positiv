import { sql } from "kysely"
import type { z } from "zod"
import type { currentProfileSchema } from "~/business/auth/auth-schemas"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { db } from "~/lib/supabase/db.server"
import type { LikertSubmissionInput } from "./likert-schema"
import { likertSubmissionSchema } from "./likert-schema"

type Viewer = Pick<z.infer<typeof currentProfileSchema>, "id" | "permissions">

export interface LikertSubmission {
  id: string
  profileId: string
  submittedAt: Date
  beenTo: string[]
  nonMonogamySince: string | null
  answers: {
    statementKey: string
    statementText: string
    answer: number
    comment: string | null
  }[]
}

const mayRead = (
  viewer: Viewer | null | undefined,
  profileId: string,
): boolean =>
  viewer?.id === profileId || can(viewer, PERMISSIONS.PROFILES_MANAGE)

export async function saveLikertSubmission(
  viewer: Viewer | null | undefined,
  input: LikertSubmissionInput,
): Promise<{ id: string }> {
  if (!viewer) throw new Error("Only a signed-in person saves their answers")

  const { beenTo, nonMonogamySince, answers } =
    likertSubmissionSchema.parse(input)

  return db.transaction().execute(async (trx) => {
    const saved = await trx
      .insertInto("likert_submissions")
      .values({
        profile_id: viewer.id,
        been_to: beenTo,
        non_monogamy_since: nonMonogamySince && `${nonMonogamySince}-01`,
      })
      .returning("id")
      .executeTakeFirstOrThrow()

    await trx
      .insertInto("likert_answers")
      .values(
        answers.map((answer, position) => ({
          submission_id: saved.id,
          position,
          statement_key: answer.statementKey,
          statement_text: answer.statementText,
          answer: answer.answer,
          comment: answer.comment,
        })),
      )
      .execute()

    return saved
  })
}

export async function listLikertSubmissions(
  profileId: string,
  viewer: Viewer | null | undefined,
): Promise<{ id: string; submittedAt: Date }[]> {
  if (!mayRead(viewer, profileId)) return []

  const rows = await db
    .selectFrom("likert_submissions")
    .select(["id", "submitted_at"])
    .where("profile_id", "=", profileId)
    .orderBy("submitted_at", "desc")
    .orderBy("id", "desc")
    .execute()

  return rows.map((row) => ({
    id: row.id,
    submittedAt: new Date(row.submitted_at),
  }))
}

export async function getLikertSubmission(
  submissionId: string,
  viewer: Viewer | null | undefined,
): Promise<LikertSubmission | null> {
  const submission = await db
    .selectFrom("likert_submissions")
    .select([
      "id",
      "profile_id",
      "submitted_at",
      "been_to",
      sql<
        string | null
      >`to_char(non_monogamy_since, 'YYYY-MM')`.as("non_monogamy_since"),
    ])
    .where("id", "=", submissionId)
    .executeTakeFirst()

  if (!submission || !mayRead(viewer, submission.profile_id)) return null

  const answers = await db
    .selectFrom("likert_answers")
    .select(["statement_key", "statement_text", "answer", "comment"])
    .where("submission_id", "=", submission.id)
    .orderBy("position")
    .execute()

  return {
    id: submission.id,
    profileId: submission.profile_id,
    submittedAt: new Date(submission.submitted_at),
    beenTo: submission.been_to,
    nonMonogamySince: submission.non_monogamy_since,
    answers: answers.map((answer) => ({
      statementKey: answer.statement_key,
      statementText: answer.statement_text,
      answer: answer.answer,
      comment: answer.comment,
    })),
  }
}

export async function hasAnsweredLikert(
  viewer: Viewer | null | undefined,
): Promise<boolean> {
  if (!viewer) return false

  const row = await db
    .selectFrom("likert_submissions")
    .select("id")
    .where("profile_id", "=", viewer.id)
    .limit(1)
    .executeTakeFirst()

  return row !== undefined
}

export interface LikertRespondents {
  answered: number
  total: number
}

// Who should answer is everyone with a complete profile: the scale is asked
// of anyone before their first signup. Answered means sent at least once;
// a half-filled scale lives only in the browser and does not count.
export async function countLikertRespondents(): Promise<{
  everyone: LikertRespondents
  veterans: LikertRespondents
}> {
  const row = await db
    .selectFrom("profiles")
    .where("basic_data_filled", "=", true)
    .select((eb) => {
      const answered = eb.exists(
        eb
          .selectFrom("likert_submissions")
          .select("likert_submissions.id")
          .whereRef("likert_submissions.profile_id", "=", "profiles.id"),
      )
      return [
        eb.fn.countAll<string>().as("total"),
        eb.fn
          .countAll<string>()
          .filterWhere(answered)
          .as("answered"),
        eb.fn
          .countAll<string>()
          .filterWhere("is_veteran", "=", true)
          .as("veterans_total"),
        eb.fn
          .countAll<string>()
          .filterWhere((f) => f.and([f("is_veteran", "=", true), answered]))
          .as("veterans_answered"),
      ]
    })
    .executeTakeFirstOrThrow()

  return {
    everyone: { answered: Number(row.answered), total: Number(row.total) },
    veterans: {
      answered: Number(row.veterans_answered),
      total: Number(row.veterans_total),
    },
  }
}
