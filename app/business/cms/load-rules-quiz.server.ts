import { logger } from "~/lib/logger/logger.server"
import { codeRulesQuiz, type RulesQuiz } from "./rules-quiz"
import { rulesQuizCache } from "./rules-quiz-cache.server"

export async function loadRulesQuiz(): Promise<RulesQuiz> {
  try {
    return await rulesQuizCache.get()
  } catch (error) {
    logger.error("Could not load the rules quiz, using the code quiz", {
      error: error instanceof Error ? error.message : String(error),
    })
    return codeRulesQuiz()
  }
}
