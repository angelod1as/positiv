import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import {
  type AnswerRules,
  type CommentMode,
  commentedAnswerSchema,
} from "~/components/forms/runtime/commented-answer"
import { LIKERT_CHOICES } from "~/components/forms/runtime/likert"
import type { Question } from "~/components/forms/runtime/question.types"
import { ratingSchema } from "~/components/forms/runtime/rating"
import { likertCopy } from "~/copy/forms"
import { surveyCopy } from "~/copy/survey"
import { zod } from "~/lib/helpers/zod"

const TEXT_MAX = 5000

function commentMode(question: SurveyQuestion): CommentMode {
  if (question.answerType === "text" || !question.hasComment) return "none"
  return question.commentRequired ? "required" : "optional"
}

function textSchema(required: boolean) {
  const text = zod.string().max(TEXT_MAX, surveyCopy.textTooLong)
  return required
    ? text.refine((value) => value.trim().length > 0, {
        message: surveyCopy.textRequired,
      })
    : text.optional()
}

function choiceSchemas(
  question: Extract<SurveyQuestion, { answerType: "single" | "multiple" }>,
  rules: AnswerRules,
) {
  const keys = question.options.map((option) => option.key) as [
    string,
    ...string[],
  ]
  const choice = zod.enum(keys, { message: likertCopy.choiceRequired })

  if (question.answerType === "single") {
    if (rules.comment !== "none") {
      return commentedAnswerSchema("choice", choice, rules)
    }
    return rules.required ? choice : choice.optional()
  }

  const choices = zod.array(choice)
  if (rules.comment !== "none") {
    return commentedAnswerSchema("choices", choices, rules)
  }
  return rules.required
    ? choices.min(1, likertCopy.choiceRequired)
    : choices.optional()
}

/**
 * The post-event survey as Sanity has it now, asked through the form
 * runtime: one question per entry, keyed by the question's key, with the
 * answer and comment rules the Studio gives it.
 */
export function buildSurveyQuestions(
  questions: readonly SurveyQuestion[],
): Question[] {
  return questions.map((question) => {
    const base = { id: question.key, prompt: question.text }
    const comment = commentMode(question)
    const rules: AnswerRules = { required: question.required, comment }

    switch (question.answerType) {
      case "rating":
        return {
          ...base,
          input: { kind: "rating", comment },
          schema: ratingSchema(rules),
        }
      case "likert":
        return {
          ...base,
          input: { kind: "likert", comment },
          schema: commentedAnswerSchema(
            "choice",
            zod.enum(LIKERT_CHOICES),
            rules,
          ),
        }
      case "single":
        return {
          ...base,
          input: {
            kind: "radio",
            options: question.options.map(({ key, label }) => ({
              label,
              value: key,
            })),
            comment,
          },
          schema: choiceSchemas(question, rules),
        }
      case "multiple":
        return {
          ...base,
          input: {
            kind: "checkbox",
            options: question.options.map(({ key, label }) => ({
              label,
              value: key,
            })),
            comment,
          },
          schema: choiceSchemas(question, rules),
        }
      case "text":
        return {
          ...base,
          input: { kind: "textarea" },
          schema: textSchema(question.required),
        }
    }
  })
}
