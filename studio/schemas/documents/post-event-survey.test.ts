import { describe, expect, it } from "vitest"

import { LIKERT_KEY_PATTERN } from "../../../app/business/cms/likert-key"
import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyDocument } from "../../seed/system-copy-document"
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

const blocks = (text: string) => [
  {
    _type: "block",
    _key: "b",
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: "s", text, marks: [] }],
  },
]

const textBlock = (key: string, fields: Fields) => ({
  _type: "surveyTextBlock",
  _key: key,
  ...fields,
})

// The screen's texts are required, so every document carries them.
const { _id, _type, ...texts } = systemCopyDocument(surveySystemCopyPage)

function validate(fields: Fields) {
  return validateDocumentOf("postEventSurvey", { ...texts, ...fields })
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

const memberOf = (name: string) => {
  const found = (
    questionField().of as unknown as {
      name: string
      fields: { name: string; title?: string; initialValue?: unknown }[]
      preview?: { prepare?: (value: Fields) => unknown }
    }[]
  ).find((member) => member.name === name)
  if (!found) throw new Error(`No ${name} in the list`)
  return found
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

  it("accepts a text block, with or without a title, between the questions", async () => {
    expect(
      await validate({
        questions: [
          textBlock("aviso", { body: blocks("ATENÇÃO, LEIA ISSO") }),
          question("q1", { answerType: "text" }),
          textBlock("local", {
            title: "Sobre a infraestrutura do local",
            body: blocks("O motel tem paredes finas."),
          }),
          question("q2", { answerType: "rating", hasComment: true }),
        ],
      }),
    ).toEqual([])
  })

  it("requires the text of a text block", async () => {
    expect(
      pathsOf(
        await validate({
          questions: [
            textBlock("aviso", { title: "Aviso" }),
            question("q1", { answerType: "text" }),
          ],
        }),
      ),
    ).toContain("questions.aviso.body")
  })

  it("requires a question even when there are text blocks", async () => {
    expect(
      pathsOf(
        await validate({
          questions: [textBlock("aviso", { body: blocks("Só texto.") })],
        }),
      ),
    ).toContain("questions")
  })

  it("lets a question carry supporting text", async () => {
    expect(memberOf("surveyQuestion").fields.map(({ name }) => name)).toContain(
      "description",
    )
    expect(
      await validate({
        questions: [
          question("q1", {
            answerType: "single",
            options: choices,
            description: blocks("Leia com atenção antes de responder."),
          }),
        ],
      }),
    ).toEqual([])
  })

  it("starts a new question with a comment that may be left blank", () => {
    const initial = (name: string) =>
      memberOf("surveyQuestion").fields.find((field) => field.name === name)
        ?.initialValue

    expect(initial("hasComment")).toBe(true)
    expect(initial("commentRequired")).toBe(false)
  })

  it("previews a text block by its title, or its text, as a text block", () => {
    const prepare = memberOf("surveyTextBlock").preview?.prepare

    expect(
      prepare?.({ title: "Sobre o local", body: blocks("Paredes finas.") }),
    ).toEqual({ title: "Sobre o local", subtitle: "Bloco de texto" })
    expect(prepare?.({ body: blocks("Paredes finas.") })).toEqual({
      title: "Paredes finas.",
      subtitle: "Bloco de texto",
    })
  })

  it("accepts a survey without an opening, and one with a title and text", async () => {
    expect(
      await validate({
        opening: {
          _type: "surveyOpening",
          title: "Feedback O mestre mandou",
          body: blocks("Servimos bem para servir sempre. Pode soltar o verbo."),
        },
        questions: [question("q1", { answerType: "text" })],
      }),
    ).toEqual([])
  })

  it("orders the opening, then the questions, then the screen's texts", () => {
    const names = surveyType.fields.map((field) => field.name)

    expect(names.slice(0, 2)).toEqual(["opening", "questions"])
    expect(names.slice(2)).toEqual(Object.keys(surveySystemCopyPage.fields))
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
