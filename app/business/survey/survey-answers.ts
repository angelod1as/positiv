import type { z } from "zod"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { zod } from "~/lib/helpers/zod"

// Postgres text cannot hold a NUL character.
const storableText = zod
  .string()
  .refine((text) => !text.includes("\u0000"))

// What the page sends: one entry per question the person touched, keyed by
// the question's key. Which fields count depends on the question's type.
const answerInputSchema = zod.object({
  questionKey: zod.string().min(1).max(200),
  rating: zod.number().optional(),
  choiceKeys: zod.array(zod.string().max(200)).max(50).optional(),
  text: storableText.max(5000).optional(),
  comment: storableText.max(5000).optional(),
})

const answersInputSchema = zod.array(answerInputSchema).max(200)

export type SurveyAnswerInput = z.infer<typeof answerInputSchema>

/** One stored answer, with copies of the texts the person saw. */
export type SurveyAnswerRow = {
  position: number
  questionKey: string
  questionText: string
  answerType: SurveyQuestion["answerType"]
  rating: number | null
  choiceKeys: string[] | null
  choiceLabels: string[] | null
  text: string | null
  comment: string | null
}

export type SurveyAnswersCheck =
  | { ok: true; rows: SurveyAnswerRow[] }
  | { ok: false; problems: string[] }

const filled = (value: string | undefined) => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

type Value = Pick<SurveyAnswerRow, "rating" | "choiceKeys" | "choiceLabels" | "text">

const NO_VALUE: Value = {
  rating: null,
  choiceKeys: null,
  choiceLabels: null,
  text: null,
}

// The value the answer gives the question, null when it gives none, or the
// reason it does not fit.
function readValue(
  question: SurveyQuestion,
  answer: SurveyAnswerInput,
): Value | null | string {
  switch (question.answerType) {
    case "rating":
    case "likert": {
      if (answer.choiceKeys !== undefined || answer.text !== undefined) {
        return "expects a score from 1 to 5"
      }
      if (answer.rating === undefined) return null
      if (!Number.isInteger(answer.rating) || answer.rating < 1 || answer.rating > 5) {
        return "expects a score from 1 to 5"
      }
      return { ...NO_VALUE, rating: answer.rating }
    }
    case "single":
    case "multiple": {
      if (answer.rating !== undefined || answer.text !== undefined) {
        return "expects choices"
      }
      const keys = answer.choiceKeys
      if (keys === undefined || keys.length === 0) return null
      if (question.answerType === "single" && keys.length !== 1) {
        return "expects exactly one choice"
      }
      if (new Set(keys).size !== keys.length) return "repeats an option"
      const labels: string[] = []
      for (const key of keys) {
        const option = question.options.find((candidate) => candidate.key === key)
        if (!option) return `unknown option ${key}`
        labels.push(option.label)
      }
      return { ...NO_VALUE, choiceKeys: keys, choiceLabels: labels }
    }
    case "text": {
      if (answer.rating !== undefined || answer.choiceKeys !== undefined) {
        return "expects a text"
      }
      const text = filled(answer.text)
      return text === null ? null : { ...NO_VALUE, text }
    }
  }
}

/**
 * Checks what a person sent against the survey as it is now in Sanity and
 * turns it into the rows to store. A question left without answer and
 * comment gets no row. A required comment is required even when the answer
 * may be skipped, as the Studio's question settings say.
 */
export function checkSurveyAnswers(
  questions: readonly SurveyQuestion[],
  input: unknown,
): SurveyAnswersCheck {
  const parsed = answersInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, problems: ["answers are malformed"] }

  const problems: string[] = []
  const byKey = new Map<string, SurveyAnswerInput>()
  for (const answer of parsed.data) {
    if (!questions.some((question) => question.key === answer.questionKey)) {
      problems.push(`${answer.questionKey}: not a question of the current survey`)
    } else if (byKey.has(answer.questionKey)) {
      problems.push(`${answer.questionKey}: answered twice`)
    } else {
      byKey.set(answer.questionKey, answer)
    }
  }

  const rows: SurveyAnswerRow[] = []
  questions.forEach((question, position) => {
    const answer = byKey.get(question.key) ?? { questionKey: question.key }
    const problem = (reason: string) => problems.push(`${question.key}: ${reason}`)

    const value = readValue(question, answer)
    if (typeof value === "string") return problem(value)
    if (value === null && question.required) return problem("an answer is required")

    const comment = filled(answer.comment)
    const takesComment = question.answerType !== "text" && question.hasComment
    if (comment !== null && !takesComment) {
      return problem("this question takes no comment")
    }
    if (
      comment === null &&
      question.answerType !== "text" &&
      question.commentRequired
    ) {
      return problem("a comment is required")
    }

    if (value === null && comment === null) return

    rows.push({
      position,
      questionKey: question.key,
      questionText: question.text,
      answerType: question.answerType,
      ...(value ?? NO_VALUE),
      comment,
    })
  })

  return problems.length > 0 ? { ok: false, problems } : { ok: true, rows }
}
