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

const blocks = (text: string) => [
  {
    _type: "block",
    _key: "b",
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: "s", text, marks: [] }],
  },
]

const withQuestion = (question: Record<string, unknown>) => ({
  questions: [{ key: "q", text: "Pergunta?", required: true, ...question }],
})

describe("postEventSurveySchema", () => {
  it("accepts a question of every kind", () => {
    expect(postEventSurveySchema.parse(survey)).toEqual({
      opening: null,
      items: survey.questions.map((question) => ({
        kind: "question",
        question,
      })),
      questions: survey.questions,
    })
  })

  it("keeps the text blocks in place among the questions, apart from the questions asked", () => {
    const parsed = postEventSurveySchema.parse({
      questions: [
        { _type: "surveyTextBlock", id: "aviso", title: null, body: blocks("Leia isso.") },
        survey.questions[0],
        {
          _type: "surveyTextBlock",
          id: "local",
          title: "Sobre o local",
          body: blocks("Paredes finas."),
        },
        survey.questions[4],
      ],
    })

    expect(parsed.items).toEqual([
      { kind: "text", id: "aviso", title: undefined, body: blocks("Leia isso.") },
      { kind: "question", question: survey.questions[0] },
      {
        kind: "text",
        id: "local",
        title: "Sobre o local",
        body: blocks("Paredes finas."),
      },
      { kind: "question", question: survey.questions[4] },
    ])
    expect(parsed.questions).toEqual([survey.questions[0], survey.questions[4]])
  })

  it("refuses a survey with text blocks and no question", () => {
    expect(
      postEventSurveySchema.safeParse({
        questions: [
          { _type: "surveyTextBlock", id: "aviso", title: null, body: blocks("Só texto.") },
        ],
      }).success,
    ).toBe(false)
  })

  it("leaves out a text block with neither title nor text, rather than the survey", () => {
    const parsed = postEventSurveySchema.parse({
      questions: [
        { _type: "surveyTextBlock", id: "vazio", title: " ", body: null },
        { _type: "surveyTextBlock", id: "aviso", title: "Aviso", body: blocks(" ") },
        survey.questions[0],
      ],
    })

    expect(parsed.items).toEqual([
      { kind: "text", id: "aviso", title: "Aviso", body: undefined },
      { kind: "question", question: survey.questions[0] },
    ])
  })

  it("reads a question's supporting text, and none when it has none", () => {
    const parsed = postEventSurveySchema.parse({
      questions: [
        { ...survey.questions[4], description: blocks("Sem pressa.") },
        survey.questions[0],
      ],
    })

    expect(parsed.questions[0]).toEqual({
      ...survey.questions[4],
      description: blocks("Sem pressa."),
    })
    expect(parsed.questions[1]).not.toHaveProperty("description")
  })

  it("reads an empty or blank supporting text or opening text as none", () => {
    const parsed = postEventSurveySchema.parse({
      opening: { title: null, body: blocks("   ") },
      questions: [
        { ...survey.questions[4], description: [] },
        { ...survey.questions[0], description: blocks(" ") },
      ],
    })

    expect(parsed.opening).toBeNull()
    expect(parsed.questions[0].description).toBeUndefined()
    expect(parsed.questions[1].description).toBeUndefined()
  })

  it("reads the opening, and none when it holds neither title nor text", () => {
    const opening = { title: "Feedback", body: blocks("Pode soltar o verbo.") }

    expect(postEventSurveySchema.parse({ ...survey, opening }).opening).toEqual(
      opening,
    )
    expect(
      postEventSurveySchema.parse({
        ...survey,
        opening: { title: "Feedback", body: null },
      }).opening,
    ).toEqual({ title: "Feedback", body: undefined })
    expect(
      postEventSurveySchema.parse({
        ...survey,
        opening: { title: " ", body: null },
      }).opening,
    ).toBeNull()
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

  it("refuses questions that share a key with a text block between them", () => {
    const question = survey.questions[4]
    const result = postEventSurveySchema.safeParse({
      questions: [
        question,
        { _type: "surveyTextBlock", id: "aviso", title: "Aviso", body: null },
        { ...question, text: "Outra?" },
      ],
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
