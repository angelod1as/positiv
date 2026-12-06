import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/rules-quiz-cache.server", () => ({
  rulesQuizCache: { get: vi.fn() },
}))

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { error: vi.fn() },
}))

import { rulesQuizCache } from "~/business/cms/rules-quiz-cache.server"
import { codeRulesQuiz, type RulesQuiz } from "./rules-quiz"
import { loadRulesQuiz } from "./load-rules-quiz.server"

const published: RulesQuiz = {
  opening: "um",
  questions: {
    um: {
      question: "Pergunta?",
      kind: "single",
      answers: { correct: ["Certa"], incorrect: ["Errada"] },
    },
  },
}

describe("loadRulesQuiz", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("hands back the quiz the cache holds", async () => {
    vi.mocked(rulesQuizCache.get).mockResolvedValue(published)

    await expect(loadRulesQuiz()).resolves.toEqual(published)
  })

  it("grades against the code quiz when Sanity cannot answer", async () => {
    vi.mocked(rulesQuizCache.get).mockRejectedValue(new Error("Sanity is down"))

    await expect(loadRulesQuiz()).resolves.toEqual(codeRulesQuiz())
  })
})
