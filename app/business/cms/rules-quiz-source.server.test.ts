import { afterEach, describe, expect, it, vi } from "vitest"
import { logger } from "~/lib/logger/logger.server"
import { codeRulesQuiz } from "./rules-quiz"
import { rulesQuizQuery } from "./rules-quiz-query"
import { getRulesQuiz } from "./rules-quiz-source.server"

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}))

const question = (key: string) => ({
  key,
  kind: "single",
  question: `Pergunta ${key}?`,
  correctAnswers: [`Certa ${key}`],
  incorrectAnswers: [`Errada ${key}`],
})

const published = ["um", "dois", "tres", "quatro"].map(question)

function clientReturning(document: unknown) {
  return { fetch: vi.fn().mockResolvedValue(document) }
}

afterEach(() => {
  vi.clearAllMocks()
})

describe("getRulesQuiz", () => {
  it("reads the published quiz with the quiz query", async () => {
    const client = clientReturning(published)

    const quiz = await getRulesQuiz(client)

    expect(client.fetch).toHaveBeenCalledWith(rulesQuizQuery)
    expect(quiz.opening).toBe("um")
    expect(Object.keys(quiz.questions)).toEqual(["um", "dois", "tres", "quatro"])
  })

  it("grades against the code quiz until one is published", async () => {
    expect(await getRulesQuiz(clientReturning(null))).toEqual(codeRulesQuiz())
    expect(logger.warn).toHaveBeenCalledWith(
      "The rules quiz is not published, using the code quiz",
    )
  })

  it("grades against the code quiz, and says why, when the published one cannot be passed", async () => {
    const broken = [...published, { ...question("cinco"), correctAnswers: [] }]

    expect(await getRulesQuiz(clientReturning(broken))).toEqual(codeRulesQuiz())
    expect(logger.error).toHaveBeenCalledWith(
      "The rules quiz failed validation, using the code quiz",
      expect.objectContaining({ error: expect.stringContaining("cinco") }),
    )
  })
})
