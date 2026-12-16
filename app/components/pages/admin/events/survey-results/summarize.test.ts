import { describe, expect, it } from "vitest"
import type {
  SurveyResultAnswer,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import {
  answersOf,
  averageScore,
  scoreLabel,
  scoreLegend,
  summarizeQuestion,
} from "./summarize"

const anAnswer = (
  profileId: string,
  questionKey: string,
  fields: Partial<SurveyResultAnswer> = {},
): SurveyResultAnswer => ({
  id: `${profileId}-${questionKey}`,
  profileId,
  questionKey,
  rating: null,
  choiceLabels: null,
  text: null,
  comment: null,
  discuss: false,
  ...fields,
})

const results: SurveyResults = {
  attended: 5,
  respondents: [
    { profileId: "ana", name: "Ana", submittedAt: new Date() },
    { profileId: "bia", name: "Bia", submittedAt: new Date() },
    { profileId: "caio", name: "Caio", submittedAt: new Date() },
  ],
  questions: [
    { key: "nota", text: "Que nota você dá?", answerType: "rating" },
    { key: "local", text: "O local era bom.", answerType: "likert" },
    { key: "como", text: "Como soube?", answerType: "multiple" },
    { key: "sugestao", text: "Alguma sugestão?", answerType: "text" },
  ],
  answers: [
    anAnswer("ana", "nota", { rating: 5, comment: "Linda." }),
    anAnswer("bia", "nota", { rating: 2, comment: "Fiquei mal." }),
    anAnswer("caio", "nota", { rating: 5 }),
    anAnswer("ana", "como", { choiceLabels: ["Amigos", "Instagram"] }),
    anAnswer("bia", "como", { choiceLabels: ["Amigos"] }),
    anAnswer("ana", "sugestao", { text: "Mais água." }),
    anAnswer("caio", "sugestao", { text: "Nada.", discuss: true }),
  ],
}

const question = (key: string) => {
  const found = results.questions.find((q) => q.key === key)
  if (!found) throw new Error(key)
  return found
}

describe("scoreLabel", () => {
  it("names the ends of a rating and leaves the middle as the number", () => {
    expect(scoreLabel("rating", 1)).toBe("1 (Muito ruim)")
    expect(scoreLabel("rating", 3)).toBe("3")
    expect(scoreLabel("rating", 5)).toBe("5 (Excelente)")
  })

  it("names every point of a likert scale", () => {
    expect(scoreLabel("likert", 1)).toBe("Discordo totalmente")
    expect(scoreLabel("likert", 5)).toBe("Concordo totalmente")
  })
})

describe("scoreLegend", () => {
  it("names a rating's ends", () => {
    expect(scoreLegend("rating")).toBe("1 = Muito ruim · 5 = Excelente")
  })

  it("names every point of a likert scale", () => {
    expect(scoreLegend("likert")).toBe(
      "1 = Discordo totalmente · 2 = Discordo · 3 = Depende · 4 = Concordo · 5 = Concordo totalmente",
    )
  })
})

describe("averageScore", () => {
  it("averages the scores given, to one decimal", () => {
    expect(averageScore(question("nota"), results)).toBe(4)
  })

  it("has none for a question nobody scored", () => {
    expect(averageScore(question("local"), results)).toBeNull()
  })
})

describe("summarizeQuestion", () => {
  it("spreads a score from the highest down, naming who gave each", () => {
    const summary = summarizeQuestion(question("nota"), results)

    expect(summary.answered).toBe(3)
    expect(summary.average).toBe(4)
    expect(
      summary.bars.map(({ value, people }) => ({
        value,
        names: people.map(({ name }) => name),
      })),
    ).toEqual([
      { value: 5, names: ["Ana", "Caio"] },
      { value: 4, names: [] },
      { value: 3, names: [] },
      { value: 2, names: ["Bia"] },
      { value: 1, names: [] },
    ])
  })

  it("lists a score's comments, lowest score first", () => {
    const summary = summarizeQuestion(question("nota"), results)

    expect(
      summary.entries.map(({ name, body }) => ({ name, body })),
    ).toEqual([
      { name: "Bia", body: "Fiquei mal." },
      { name: "Ana", body: "Linda." },
    ])
  })

  it("counts each choice, the most picked first", () => {
    const summary = summarizeQuestion(question("como"), results)

    expect(summary.answered).toBe(2)
    expect(
      summary.options.map(({ label, people }) => ({
        label,
        names: people.map(({ name }) => name),
      })),
    ).toEqual([
      { label: "Amigos", names: ["Ana", "Bia"] },
      { label: "Instagram", names: ["Ana"] },
    ])
  })

  it("gives every written answer in full, in the order people answered", () => {
    const summary = summarizeQuestion(question("sugestao"), results)

    expect(
      summary.entries.map(({ name, body, answer }) => ({
        name,
        body,
        discuss: answer.discuss,
      })),
    ).toEqual([
      { name: "Ana", body: "Mais água.", discuss: false },
      { name: "Caio", body: "Nada.", discuss: true },
    ])
  })
})

describe("answersOf", () => {
  it("pairs each question with the person's answer, if any", () => {
    expect(
      answersOf("bia", results).map(({ question, answer }) => [
        question.key,
        answer?.id ?? null,
      ]),
    ).toEqual([
      ["nota", "bia-nota"],
      ["local", null],
      ["como", "bia-como"],
      ["sugestao", null],
    ])
  })
})
