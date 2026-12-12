import { describe, expect, it } from "vitest"
import { postEventSurveySchema } from "./post-event-survey.schema"

const options = [
  { key: "sim", label: "Sim" },
  { key: "nao", label: "Não" },
]

const comment = { hasComment: true, commentRequired: false }

const survey = {
  questions: [
    {
      key: "festa",
      text: "Como foi a festa?",
      answerType: "rating",
      required: true,
      ...comment,
    },
    {
      key: "ciume",
      text: "Senti ciúme.",
      answerType: "likert",
      required: false,
      ...comment,
    },
    {
      key: "valor",
      text: "O valor foi justo?",
      answerType: "single",
      required: true,
      options,
      ...comment,
    },
    {
      key: "comida",
      text: "O que você comeu?",
      answerType: "multiple",
      required: false,
      options,
      hasComment: false,
      commentRequired: false,
    },
    {
      key: "sugestao",
      text: "Alguma sugestão?",
      answerType: "text",
      required: false,
    },
  ],
}

const withQuestion = (question: Record<string, unknown>) => ({
  questions: [{ key: "q", text: "Pergunta?", required: true, ...question }],
})

describe("postEventSurveySchema", () => {
  it("accepts a question of every kind", () => {
    expect(postEventSurveySchema.parse(survey)).toEqual(survey)
  })

  it("refuses a survey without questions", () => {
    expect(postEventSurveySchema.safeParse({ questions: [] }).success).toBe(
      false,
    )
  })

  it("refuses a kind of answer it does not know", () => {
    expect(
      postEventSurveySchema.safeParse(withQuestion({ answerType: "slider" }))
        .success,
    ).toBe(false)
  })

  it("refuses a blank question", () => {
    expect(
      postEventSurveySchema.safeParse(
        withQuestion({ answerType: "text", text: "  " }),
      ).success,
    ).toBe(false)
  })

  it("refuses a choice with fewer than two options", () => {
    expect(
      postEventSurveySchema.safeParse(
        withQuestion({
          answerType: "single",
          options: [options[0]],
          ...comment,
        }),
      ).success,
    ).toBe(false)
  })

  it("refuses a choice whose options share a key", () => {
    const result = postEventSurveySchema.safeParse(
      withQuestion({
        answerType: "multiple",
        options: [options[0], { key: "sim", label: "Também sim" }],
        ...comment,
      }),
    )

    expect(result.error?.issues[0].message).toContain("sim")
  })

  it("refuses questions that share a key", () => {
    const question = survey.questions[4]
    const result = postEventSurveySchema.safeParse({
      questions: [question, { ...question, text: "Outra?" }],
    })

    expect(result.error?.issues[0].message).toContain("sugestao")
  })

  it("refuses a key outside the allowed format", () => {
    expect(
      postEventSurveySchema.safeParse(
        withQuestion({ answerType: "text", key: "Chave Ruim" }),
      ).success,
    ).toBe(false)
  })

  it("refuses a required comment on a question without one", () => {
    expect(
      postEventSurveySchema.safeParse(
        withQuestion({
          answerType: "likert",
          hasComment: false,
          commentRequired: true,
        }),
      ).success,
    ).toBe(false)
  })

  it("refuses a scale without its comment settings", () => {
    expect(
      postEventSurveySchema.safeParse(withQuestion({ answerType: "rating" }))
        .success,
    ).toBe(false)
  })
})
