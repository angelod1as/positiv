import type { z } from "zod"
import { rulesQuizCopy } from "~/copy/events"
import { zod } from "~/lib/helpers/zod"
import { getRulesFormQuestions, type RulesFormQuestions } from "./rules-questions"

export const getRulesFormSchema = (
  rulesFormQuestions: RulesFormQuestions = getRulesFormQuestions(),
) => {
  return Object.entries(rulesFormQuestions).reduce(
    (acc, [key, question]) => {
      if (question.kind === "single") {
        // Single-select (radio button)
        acc[key] = zod
          .string()
          .min(1)
          .refine((answer) => question.answers.correct.includes(answer), {
            message: rulesQuizCopy.answerErrors.wrongAnswer,
          })
      } else {
        // Multiple-select (checkbox)
        acc[key] = zod
          .array(zod.string())
          .default([])
          .pipe(zod.array(zod.string()).min(1))
          .refine(
            (answers) =>
              answers.some((answer) => question.answers.correct.includes(answer)),
            { message: rulesQuizCopy.answerErrors.noneCorrect },
          )
          .refine(
            (answers) => {
              const correctAnswers = question.answers.correct
              const selectedCorrect = answers.filter((a) =>
                correctAnswers.includes(a),
              )
              return selectedCorrect.length === correctAnswers.length
            },
            { message: rulesQuizCopy.answerErrors.missingCorrect },
          )
          .refine(
            (answers) => {
              const incorrectAnswers = answers.filter(
                (a) => !question.answers.correct.includes(a),
              )
              return incorrectAnswers.length === 0
            },
            { message: rulesQuizCopy.answerErrors.hasIncorrect },
          )
      }

      return acc
    },
    {} as Record<string, z.ZodTypeAny>,
  )
}
