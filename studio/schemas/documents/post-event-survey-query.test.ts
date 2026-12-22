import { evaluate, parse } from "groq-js"
import { describe, expect, it } from "vitest"

import { postEventSurveyQuery } from "../../../app/business/cms/post-event-survey-query"
import { seedDocuments } from "../../seed/seed"

async function read(dataset: Record<string, unknown>[]) {
  const value = await evaluate(parse(postEventSurveyQuery), { dataset })
  return (await value.get()) as {
    opening: Record<string, unknown> | null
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
    const question = (key: string) =>
      survey?.questions.find((entry) => entry.key === key)

    expect(survey?.opening?.title).toBe("Feedback da festa")
    expect(survey?.questions[0]).toMatchObject({
      _type: "surveyTextBlock",
      id: "aviso-leia-isso",
      title: "ATENÇÃO, LEIA ISSO",
    })
    // A text question keeps none of the options it held as a choice.
    expect(question("92d188c4-c06f-49ed-90fb-7b4a6da57dab")).toEqual({
      key: "92d188c4-c06f-49ed-90fb-7b4a6da57dab",
      text: "Há algo no grupo do whatsapp que te incomoda? O quê?",
      answerType: "text",
      required: true,
    })
    expect(question("f060ff13-8bef-46ac-be87-514b8a3712da")).toEqual({
      key: "f060ff13-8bef-46ac-be87-514b8a3712da",
      text: "Você fez alguma coisa na festa que foi planejada previamente no wishboard?",
      answerType: "single",
      required: true,
      hasComment: true,
      commentRequired: false,
      options: [
        { key: expect.any(String), label: "Sim" },
        { key: expect.any(String), label: "Não" },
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

  it("reads a question's supporting text only when it has one", async () => {
    const description = [
      {
        _type: "block",
        _key: "d",
        style: "normal",
        markDefs: [],
        children: [{ _type: "span", _key: "s", text: "Leia antes.", marks: [] }],
      },
    ]
    const survey = await read(
      surveyWith({ answerType: "text", required: true, description }),
    )

    expect(survey?.questions[0]).toEqual({
      key: "q",
      text: "Pergunta?",
      answerType: "text",
      required: true,
      description,
    })
  })

  it("reads a text block with its title and text, and nothing a question has", async () => {
    const body = [
      {
        _type: "block",
        _key: "b",
        style: "normal",
        markDefs: [],
        children: [{ _type: "span", _key: "s", text: "Sobre o local.", marks: [] }],
      },
    ]
    const survey = await read([
      {
        _id: "postEventSurvey",
        _type: "postEventSurvey",
        questions: [
          {
            _type: "surveyTextBlock",
            _key: "bloco",
            title: "Sobre a infraestrutura do local",
            body,
            required: true,
          },
        ],
      },
    ])

    expect(survey?.questions[0]).toEqual({
      _type: "surveyTextBlock",
      id: "bloco",
      title: "Sobre a infraestrutura do local",
      body,
    })
  })

  it("reads the opening, or nothing when there is none", async () => {
    const body = [
      {
        _type: "block",
        _key: "o",
        style: "normal",
        markDefs: [],
        children: [{ _type: "span", _key: "s", text: "Pode soltar o verbo.", marks: [] }],
      },
    ]

    expect((await read(surveyWith({ answerType: "text" })))?.opening).toBeNull()
    expect(
      (
        await read([
          {
            _id: "postEventSurvey",
            _type: "postEventSurvey",
            opening: { _type: "surveyOpening", title: "Feedback", body },
            questions: [],
          },
        ])
      )?.opening,
    ).toEqual({ title: "Feedback", body })
  })
})
