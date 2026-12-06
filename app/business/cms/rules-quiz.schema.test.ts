import { describe, expect, it } from "vitest"
import { codeRulesQuiz } from "./rules-quiz"
import { rulesQuizSchema } from "./rules-quiz.schema"

const question = (key: string, fields: Record<string, unknown> = {}) => ({
  key,
  kind: "single",
  question: `Pergunta ${key}?`,
  correctAnswers: [`Certa ${key}`],
  incorrectAnswers: [`Errada ${key}`],
  ...fields,
})

const published = [
  question("abertura"),
  question("dois", {
    kind: "multiple",
    correctAnswers: ["Uma", "Outra"],
  }),
  question("tres"),
  question("quatro"),
]

describe("rulesQuizSchema", () => {
  it("reads the published questions as the quiz, opening on the first", () => {
    const quiz = rulesQuizSchema.parse(published)

    expect(quiz.opening).toBe("abertura")
    expect(Object.keys(quiz.questions)).toEqual([
      "abertura",
      "dois",
      "tres",
      "quatro",
    ])
    expect(quiz.questions.dois).toEqual({
      question: "Pergunta dois?",
      kind: "multiple",
      answers: { correct: ["Uma", "Outra"], incorrect: ["Errada dois"] },
    })
  })

  it("reads the quiz the migration writes from code back as the code quiz", () => {
    const { questions } = codeRulesQuiz()
    const written = Object.entries(questions).map(([key, entry]) => ({
      key,
      kind: entry.kind,
      question: entry.question,
      correctAnswers: entry.answers.correct,
      incorrectAnswers: entry.answers.incorrect,
    }))

    expect(rulesQuizSchema.parse(written)).toEqual(codeRulesQuiz())
  })

  it("rejects a question nobody can get right", () => {
    expect(
      rulesQuizSchema.safeParse([
        ...published.slice(1),
        question("cinco", { correctAnswers: [] }),
      ]).success,
    ).toBe(false)
  })

  it("rejects a quiz too short for the veterans' run", () => {
    expect(rulesQuizSchema.safeParse(published.slice(1)).success).toBe(false)
  })

  it("rejects a kind it does not know", () => {
    expect(
      rulesQuizSchema.safeParse([
        ...published,
        question("cinco", { kind: "text" }),
      ]).success,
    ).toBe(false)
  })

  it("rejects a question without its key", () => {
    expect(
      rulesQuizSchema.safeParse([...published, question("")]).success,
    ).toBe(false)
  })
})
