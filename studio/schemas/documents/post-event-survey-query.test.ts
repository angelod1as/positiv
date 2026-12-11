import { evaluate, parse } from "groq-js"
import { describe, expect, it } from "vitest"

import { postEventSurveyQuery } from "../../../app/business/cms/post-event-survey-query"
import { seedDocuments } from "../../seed/seed"

async function read(dataset: Record<string, unknown>[]) {
  const value = await evaluate(parse(postEventSurveyQuery), { dataset })
  return (await value.get()) as {
    questions: Record<string, unknown>[]
  } | null
}

const surveyWith = (question: Record<string, unknown>) => [
  {
    _id: "postEventSurvey",
    _type: "postEventSurvey",
    questions: [
      {
        _type: "surveyQuestion",
        _key: "q",
        key: "q",
        text: "Pergunta?",
        ...question,
      },
    ],
  },
]

describe("postEventSurveyQuery", () => {
  it("reads nothing while the survey is not published", async () => {
    expect(await read([])).toBeNull()
  })

  it("reads the seeded survey with only the fields each kind uses", async () => {
    const survey = await read(seedDocuments("image-asset"))

    expect(survey?.questions[0]).toEqual({
      key: "visao-geral",
      text: "Qual foi sua visão geral sobre a festa?",
      answerType: "text",
      required: true,
    })
    expect(survey?.questions.find(({ key }) => key === "valor-justo")).toEqual({
      key: "valor-justo",
      text: "Você achou que o valor pago pela festa foi justo?",
      answerType: "single",
      required: true,
      hasComment: false,
      commentRequired: false,
      options: [
        { key: "sim", label: "Sim" },
        { key: "nao", label: "Não" },
      ],
    })
  })

  it("drops the options and comment a text question kept from another kind", async () => {
    const survey = await read(
      surveyWith({
        answerType: "text",
        required: true,
        hasComment: true,
        commentRequired: true,
        options: [{ _key: "a", key: "a", label: "A" }],
      }),
    )

    expect(survey?.questions[0]).toEqual({
      key: "q",
      text: "Pergunta?",
      answerType: "text",
      required: true,
    })
  })

  it("drops the options a scale kept from a choice", async () => {
    const survey = await read(
      surveyWith({
        answerType: "rating",
        options: [{ _key: "a", key: "a", label: "A" }],
      }),
    )

    expect(survey?.questions[0]).not.toHaveProperty("options")
  })

  it("reads an unset switch as off", async () => {
    const survey = await read(surveyWith({ answerType: "likert" }))

    expect(survey?.questions[0]).toMatchObject({
      required: false,
      hasComment: false,
      commentRequired: false,
    })
  })

  it("reads a required comment as off once the comment is gone", async () => {
    const survey = await read(
      surveyWith({
        answerType: "rating",
        hasComment: false,
        commentRequired: true,
      }),
    )

    expect(survey?.questions[0]).toMatchObject({
      hasComment: false,
      commentRequired: false,
    })
  })
})
