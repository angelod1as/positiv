import { describe, expect, it } from "vitest"

import { LIKERT_KEY_PATTERN } from "../../../app/business/cms/likert-key"
import { pathsOf } from "../../test/errors"
import { validateDocumentOf } from "../../test/validate"
import {
  newSurveyKey,
  postEventSurvey as surveyType,
} from "./post-event-survey"

type Fields = Record<string, unknown>

const option = (key: string, label: string) => ({
  _type: "surveyOption",
  _key: key,
  key,
  label,
})

const question = (key: string, fields: Fields) => ({
  _type: "surveyQuestion",
  _key: key,
  key,
  text: `Pergunta ${key}?`,
  required: false,
  ...fields,
})

const choices = [option("sim", "Sim"), option("nao", "Não")]

const ANSWER_TYPES = ["rating", "likert", "single", "multiple", "text"]

function validate(fields: Fields) {
  return validateDocumentOf("postEventSurvey", fields)
}

const questionField = () =>
  surveyType.fields.find((field) => field.name === "questions") as unknown as {
    description: string
    of: {
      fields: {
        name: string
        hidden?: unknown
        options?: { list?: { value: string; title: string }[] }
      }[]
    }[]
  }

const fieldOf = (name: string) => {
  const found = questionField().of[0].fields.find(
    (field) => field.name === name,
  )
  if (!found) throw new Error(`No ${name} on a question`)
  return found
}

const hiddenFor = (name: string, parent: Fields) => {
  const { hidden } = fieldOf(name)
  return typeof hidden === "function" ? hidden({ parent }) : hidden
}

describe("postEventSurvey", () => {
  it.each(ANSWER_TYPES)("accepts a %s question", async (answerType) => {
    const options =
      answerType === "single" || answerType === "multiple"
        ? { options: choices }
        : {}

    expect(
      await validate({
        questions: [question("q1", { answerType, ...options })],
      }),
    ).toEqual([])
  })

  it.each([
    [false, false, false],
    [true, false, false],
    [true, true, false],
    [true, true, true],
    [false, true, true],
  ])(
    "accepts any mix of answer required %s, comment %s, comment required %s",
    async (required, hasComment, commentRequired) => {
      expect(
        await validate({
          questions: [
            question("q1", {
              answerType: "rating",
              required,
              hasComment,
              commentRequired,
            }),
          ],
        }),
      ).toEqual([])
    },
  )

  it("offers the five kinds of answer, named in Portuguese", () => {
    expect(fieldOf("answerType").options?.list).toEqual([
      { value: "rating", title: "Avaliação (1 a 5)" },
      {
        value: "likert",
        title: "Likert (Discordo totalmente a Concordo totalmente)",
      },
      { value: "single", title: "Escolha única" },
      { value: "multiple", title: "Escolhas múltiplas" },
      { value: "text", title: "Texto" },
    ])
  })

  it("requires at least one question", async () => {
    expect(pathsOf(await validate({ questions: [] }))).toContain("questions")
  })

  it("requires the kind of answer", async () => {
    expect(
      pathsOf(await validate({ questions: [question("q1", {})] })),
    ).toContain("questions.q1.answerType")
  })

  it("rejects a blank question", async () => {
    expect(
      pathsOf(
        await validate({
          questions: [question("q1", { answerType: "text", text: "   " })],
        }),
      ),
    ).toContain("questions.q1.text")
  })

  it.each(["single", "multiple"])(
    "asks a %s question for at least two options",
    async (answerType) => {
      expect(
        pathsOf(
          await validate({
            questions: [
              question("q1", { answerType, options: [option("a", "Sim")] }),
            ],
          }),
        ),
      ).toContain("questions.q1.options")
    },
  )

  it("rejects a blank option", async () => {
    expect(
      pathsOf(
        await validate({
          questions: [
            question("q1", {
              answerType: "single",
              options: [option("a", "Sim"), option("b", "  ")],
            }),
          ],
        }),
      ),
    ).toContain("questions.q1.options.b.label")
  })

  it("flags each question that shares its key with another", async () => {
    const questions = [
      question("q1", { answerType: "text" }),
      { ...question("q2", { answerType: "text" }), key: "q1" },
      question("q3", { answerType: "text" }),
    ]

    expect(pathsOf(await validate({ questions }))).toEqual([
      "questions.q1",
      "questions.q2",
    ])
  })

  it("flags each option that shares its key with another", async () => {
    const options = [option("a", "Sim"), { ...option("b", "Não"), key: "a" }]

    expect(
      pathsOf(
        await validate({
          questions: [question("q1", { answerType: "single", options })],
        }),
      ),
    ).toEqual(["questions.q1.options.a", "questions.q1.options.b"])
  })

  it("rejects a question key outside the allowed format", async () => {
    expect(
      pathsOf(
        await validate({
          questions: [question("Chave Ruim", { answerType: "text" })],
        }),
      ),
    ).toContain("questions.Chave Ruim.key")
  })

  it("keeps the question and option keys out of the editor's sight", () => {
    expect(fieldOf("key").hidden).toBe(true)
    const options = fieldOf("options") as unknown as {
      of: { fields: { name: string; hidden?: unknown }[] }[]
    }
    expect(
      options.of[0].fields.find((field) => field.name === "key")?.hidden,
    ).toBe(true)
  })

  it("shows the options only to a choice question", () => {
    expect(hiddenFor("options", { answerType: "single" })).toBe(false)
    expect(hiddenFor("options", { answerType: "multiple" })).toBe(false)
    expect(hiddenFor("options", { answerType: "rating" })).toBe(true)
    expect(hiddenFor("options", { answerType: "text" })).toBe(true)
  })

  it("offers no comment on a text question", () => {
    expect(hiddenFor("hasComment", { answerType: "text" })).toBe(true)
    expect(hiddenFor("hasComment", { answerType: "rating" })).toBe(false)
  })

  it("asks whether the comment is required only once there is a comment", () => {
    expect(
      hiddenFor("commentRequired", { answerType: "single", hasComment: false }),
    ).toBe(true)
    expect(
      hiddenFor("commentRequired", { answerType: "single", hasComment: true }),
    ).toBe(false)
    expect(
      hiddenFor("commentRequired", { answerType: "text", hasComment: true }),
    ).toBe(true)
  })

  it("says a required comment holds even when the answer may be skipped", () => {
    expect(
      (fieldOf("commentRequired") as unknown as { description: string })
        .description,
    ).toContain("mesmo com a resposta opcional")
  })

  it("warns the editor to make a new question when the meaning changes", () => {
    expect(questionField().description).toContain(
      "mudou o sentido? apague e crie uma pergunta nova",
    )
  })

  it("titles the preview Pesquisa pós-festa", () => {
    expect(surveyType.preview?.prepare?.()).toEqual({
      title: "Pesquisa pós-festa",
    })
  })
})

describe("newSurveyKey", () => {
  it("makes a fresh key in the allowed format every time", () => {
    const first = newSurveyKey()
    expect(first).toMatch(LIKERT_KEY_PATTERN)
    expect(newSurveyKey()).not.toBe(first)
  })
})
