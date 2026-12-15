import { describe, expect, it } from "vitest"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { buildSurveyQuestions } from "./build-survey-questions"

const options = [
  { key: "a", label: "Sim" },
  { key: "b", label: "Não" },
]

const question = (overrides: Partial<SurveyQuestion>): SurveyQuestion =>
  ({
    key: "q",
    text: "Como foi?",
    required: true,
    answerType: "rating",
    hasComment: false,
    commentRequired: false,
    ...overrides,
  }) as SurveyQuestion

const build = (overrides: Partial<SurveyQuestion>) =>
  buildSurveyQuestions([question(overrides)])[0]

describe("buildSurveyQuestions", () => {
  it("asks each question by its key, with its text as the prompt", () => {
    const built = build({ key: "festa", text: "Como foi a festa?" })

    expect(built.id).toBe("festa")
    expect(built.prompt).toBe("Como foi a festa?")
  })

  it("draws no comment box where the question takes none", () => {
    expect(build({ answerType: "rating" }).input).toEqual({
      kind: "rating",
      comment: "none",
    })
    expect(build({ answerType: "likert" }).input).toEqual({
      kind: "likert",
      comment: "none",
    })
  })

  it("draws an optional or a required comment box as the question says", () => {
    expect(build({ hasComment: true }).input).toMatchObject({
      comment: "optional",
    })
    expect(
      build({ hasComment: true, commentRequired: true }).input,
    ).toMatchObject({ comment: "required" })
  })

  it("asks for a score on a required rating", () => {
    const { schema } = build({ answerType: "rating" })

    expect(schema.safeParse(undefined).success).toBe(false)
    expect(schema.safeParse({ score: 4 }).success).toBe(true)
  })

  it("lets an optional question be skipped", () => {
    const { schema } = build({ answerType: "likert", required: false })

    expect(schema.safeParse(undefined).success).toBe(true)
  })

  it("asks for a comment even when the answer may be skipped", () => {
    const { schema } = build({
      answerType: "likert",
      required: false,
      hasComment: true,
      commentRequired: true,
    })

    expect(schema.safeParse({ comment: "Foi ótima" }).success).toBe(true)
    expect(schema.safeParse(undefined).success).toBe(false)
  })

  it("answers a Likert question with one of its five points", () => {
    const { schema } = build({ answerType: "likert" })

    expect(schema.safeParse({ choice: "agree" }).success).toBe(true)
    expect(schema.safeParse({ choice: "maybe" }).success).toBe(false)
  })

  it("offers a single choice's options as radios answered by key", () => {
    const built = build({ answerType: "single", options } as Partial<SurveyQuestion>)

    expect(built.input).toEqual({
      kind: "radio",
      options: [
        { label: "Sim", value: "a" },
        { label: "Não", value: "b" },
      ],
      comment: "none",
    })
    expect(built.schema.safeParse("a").success).toBe(true)
    expect(built.schema.safeParse("z").success).toBe(false)
    expect(built.schema.safeParse(undefined).success).toBe(false)
  })

  it("keeps a single choice's comment beside the choice", () => {
    const { schema } = build({
      answerType: "single",
      options,
      hasComment: true,
    } as Partial<SurveyQuestion>)

    expect(schema.safeParse({ choice: "a", comment: "ok" }).success).toBe(true)
  })

  it("offers a multiple choice's options as checkboxes", () => {
    const built = build({ answerType: "multiple", options } as Partial<SurveyQuestion>)

    expect(built.input).toMatchObject({ kind: "checkbox" })
    expect(built.schema.safeParse(["a", "b"]).success).toBe(true)
    expect(built.schema.safeParse([]).success).toBe(false)
  })

  it("lets an optional multiple choice be left empty", () => {
    const { schema } = build({
      answerType: "multiple",
      options,
      required: false,
    } as Partial<SurveyQuestion>)

    expect(schema.safeParse(undefined).success).toBe(true)
    expect(schema.safeParse([]).success).toBe(true)
  })

  it("asks a text question in a text area, not blank when required", () => {
    const built = build({ answerType: "text" } as Partial<SurveyQuestion>)

    expect(built.input).toEqual({ kind: "textarea" })
    expect(built.schema.safeParse("   ").success).toBe(false)
    expect(built.schema.safeParse("Adorei").success).toBe(true)
  })

  it("lets an optional text question be left blank", () => {
    const { schema } = build({
      answerType: "text",
      required: false,
    } as Partial<SurveyQuestion>)

    expect(schema.safeParse(undefined).success).toBe(true)
    expect(schema.safeParse("").success).toBe(true)
  })
})
