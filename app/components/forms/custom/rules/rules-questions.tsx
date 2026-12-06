import {
  codeRulesQuiz,
  type RulesQuizQuestion,
} from "~/business/cms/rules-quiz"
import type { rulesQuestionsCopy } from "~/copy/system/rules-quiz"

export type RulesFormQuestion = RulesQuizQuestion

export type RulesFormQuestions = Record<string, RulesFormQuestion>

/** The quiz written in code, which the app grades against when none is published. */
export const getRulesFormQuestions = (): Record<
  keyof typeof rulesQuestionsCopy,
  RulesFormQuestion
> =>
  codeRulesQuiz().questions as Record<
    keyof typeof rulesQuestionsCopy,
    RulesFormQuestion
  >
