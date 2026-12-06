import { createContentCache } from "./content-cache.server"
import { getRulesQuiz } from "./rules-quiz-source.server"

export const rulesQuizCache = createContentCache({
  name: "Rules quiz",
  load: () => getRulesQuiz(),
})
