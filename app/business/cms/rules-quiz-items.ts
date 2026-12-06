// No ~ imports: the Studio package imports this file for its seed and
// migration.
import type { RulesQuiz } from "./rules-quiz"

export type RulesQuizItem = {
  _type: "rulesQuizQuestion"
  _key: string
  key: string
  kind: "single" | "multiple"
  question: string
  correctAnswers: string[]
  incorrectAnswers: string[]
}

/**
 * A quiz as the Regras document stores it, the opening question first. Each
 * question keeps its id as its key, so a run dealt before the quiz moved to
 * the Studio still names the same questions.
 */
export function rulesQuizItems({ opening, questions }: RulesQuiz): RulesQuizItem[] {
  const ids = [opening, ...Object.keys(questions).filter((id) => id !== opening)]

  return ids.map((id) => {
    const { question, kind, answers } = questions[id]
    return {
      _type: "rulesQuizQuestion",
      _key: id,
      key: id,
      kind,
      question,
      correctAnswers: answers.correct,
      incorrectAnswers: answers.incorrect,
    }
  })
}
