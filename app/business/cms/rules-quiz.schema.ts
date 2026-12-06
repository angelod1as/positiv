import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import {
  questionProblems,
  quizProblems,
  type RulesQuiz,
  type RulesQuizQuestion,
} from "./rules-quiz"

const questionSchema = zod.object({
  key: zod.string().min(1),
  kind: zod.enum(["single", "multiple"]),
  question: zod.string(),
  correctAnswers: zod.array(zod.string()),
  incorrectAnswers: zod.array(zod.string()),
})

type PublishedQuestion = z.infer<typeof questionSchema>

const toQuestion = ({
  question,
  kind,
  correctAnswers,
  incorrectAnswers,
}: PublishedQuestion): RulesQuizQuestion => ({
  question,
  kind,
  answers: { correct: correctAnswers, incorrect: incorrectAnswers },
})

/**
 * The published quiz, held to the same checks the Studio runs before it lets
 * an Editor publish, so a quiz nobody can pass never becomes the gate.
 */
export const rulesQuizSchema = zod
  .array(questionSchema)
  .superRefine((questions, context) => {
    const problems = [
      ...quizProblems(questions),
      ...questions.flatMap((question) =>
        questionProblems(toQuestion(question)).map(
          (problem) => `${question.key}: ${problem}`,
        ),
      ),
    ]
    for (const message of problems) {
      context.addIssue({ code: "custom", message })
    }
  })
  .transform(
    (questions): RulesQuiz => ({
      opening: questions[0].key,
      questions: Object.fromEntries(
        questions.map((question) => [question.key, toQuestion(question)]),
      ),
    }),
  )
