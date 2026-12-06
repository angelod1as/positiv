import { logger } from "~/lib/logger/logger.server"
import { zod } from "~/lib/helpers/zod"
import { codeRulesQuiz, type RulesQuiz } from "./rules-quiz"
import { rulesQuizQuery } from "./rules-quiz-query"
import { rulesQuizSchema } from "./rules-quiz.schema"
import { createSanityClient } from "./sanity-client.server"

type RulesQuizClient = { fetch(query: string): Promise<unknown> }

// The quiz is a gate: without a valid published quiz the app grades against the
// one in code rather than let nobody, or everybody, through.
export async function getRulesQuiz(
  client: RulesQuizClient = createSanityClient(),
): Promise<RulesQuiz> {
  const document = await client.fetch(rulesQuizQuery)
  if (document === null || document === undefined) {
    // Expected until the migration has written the quiz: not an incident.
    logger.warn("The rules quiz is not published, using the code quiz")
    return codeRulesQuiz()
  }

  const result = rulesQuizSchema.safeParse(document)
  if (result.success) return result.data
  logger.error("The rules quiz failed validation, using the code quiz", {
    error: zod.prettifyError(result.error),
  })
  return codeRulesQuiz()
}
