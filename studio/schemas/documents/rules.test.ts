import { describe, expect, it } from "vitest"

import { pathsOf } from "../../test/errors"
import { paragraphs } from "../../test/portable-text"
import { validateDocumentOf } from "../../test/validate"
import { rulesSystemCopy } from "../../../app/copy/system/rules"
import { markdownToLongPortableText } from "../../seed/markdown"
import { codeRulesQuiz } from "../../../app/business/cms/rules-quiz"
import { rulesQuizItems } from "../../../app/business/cms/rules-quiz-items"
import { rules as rulesType } from "./rules"

const callout = (key: string, fields: Record<string, unknown> = {}) => ({
  _type: "callout",
  _key: key,
  emoji: "👍",
  title: "Apenas SIM é SIM",
  body: paragraphs("Essa é nossa regra de ouro do rolê."),
  color: "neutral",
  ...fields,
})

const valid = {
  ...rulesSystemCopy,
  rulesIntro: markdownToLongPortableText(rulesSystemCopy.rulesIntro),
  generalRules: [callout("g1")],
  agreements: [callout("a1")],
  privateRules: [callout("p1")],
  quiz: rulesQuizItems(codeRulesQuiz()),
}

function validate(fields: Record<string, unknown>) {
  return validateDocumentOf("rules", { ...valid, ...fields })
}

describe("rules", () => {
  it("keeps the rules first, then the texts of each screen in its section", () => {
    const fields = rulesType.fields.map((field) => [
      field.name,
      "fieldset" in field ? field.fieldset : undefined,
    ])

    expect(fields.slice(0, 3)).toEqual([
      ["generalRules", undefined],
      ["agreements", undefined],
      ["privateRules", undefined],
    ])
    expect(fields).toContainEqual(["rulesIntro", "eventRules"])
    expect(fields).toContainEqual(["rulesPageTitle", "rulesPage"])
  })

  it("requires the page texts", async () => {
    expect(pathsOf(await validate({ quizTitle: undefined }))).toContain(
      "quizTitle",
    )
  })

  it("accepts one list of rules for each part", async () => {
    expect(await validate({})).toEqual([])
  })

  it.each(["generalRules", "agreements"])(
    "requires at least one rule in %s",
    async (part) => {
      expect(pathsOf(await validate({ [part]: [] }))).toContain(part)
    },
  )

  it.each([[[]], [undefined]])(
    "publishes without Regras Privadas while they are being written (%j)",
    async (privateRules) => {
      expect(await validate({ privateRules })).toEqual([])
    },
  )

  it("accepts Callouts of any colour, with or without emoji and title", async () => {
    expect(
      await validate({
        agreements: [callout("a1", { emoji: undefined, title: undefined })],
        privateRules: [callout("p1", { color: "red" })],
      }),
    ).toEqual([])
  })

  it("offers only the Callout when adding to a part", () => {
    const parts = rulesType.fields.slice(0, 3) as unknown as {
      of: { type: string }[]
    }[]

    for (const part of parts) {
      expect(part.of.map(({ type }) => type)).toEqual(["callout"])
    }
  })

  it("checks a Callout in the Rules as it does on a Page", async () => {
    const callout = {
      _type: "callout",
      _key: "g1",
      emoji: "nada",
      body: undefined,
      color: "neutral",
    }

    const paths = pathsOf(await validate({ generalRules: [callout] }))

    expect(paths).toContain("generalRules.g1.emoji")
    expect(paths).toContain("generalRules.g1.body")
  })
})

describe("the rules quiz", () => {
  const [opening, ...others] = valid.quiz

  const withQuestion = (fields: Record<string, unknown>) => ({
    quiz: [opening, ...others.slice(1), { ...others[0], ...fields }],
  })

  const errorsOn = async (fields: Record<string, unknown>) =>
    (await validate(withQuestion(fields)))
      .filter((error) => error.path === `quiz.${others[0]._key}`)
      .map((error) => error.message)

  it("sits right after the notice that the quiz is shuffled", () => {
    const names = rulesType.fields.map((field) => field.name)
    const quiz = rulesType.fields.find((field) => field.name === "quiz")

    expect(names.indexOf("quiz")).toBe(names.indexOf("shuffleNotice") + 1)
    expect(quiz && "fieldset" in quiz ? quiz.fieldset : undefined).toBe(
      "eventRules",
    )
  })

  it("is required, so the gate never goes blank", async () => {
    expect(pathsOf(await validate({ quiz: undefined }))).toContain("quiz")
  })

  it("needs enough questions for the veterans' short run", async () => {
    expect(pathsOf(await validate({ quiz: valid.quiz.slice(0, 3) }))).toContain(
      "quiz",
    )
  })

  it("refuses a question nobody can get right", async () => {
    expect(await errorsOn({ correctAnswers: [] })).toEqual([
      "Marque pelo menos uma resposta certa.",
    ])
  })

  it("refuses a single-answer question with two right answers", async () => {
    expect(
      await errorsOn({ kind: "single", correctAnswers: ["Uma", "Outra"] }),
    ).toEqual([
      "Uma pergunta de resposta única tem exatamente uma resposta certa. Com mais de uma, escolha resposta múltipla.",
    ])
  })

  it("refuses a multiple-answer question with one right answer", async () => {
    expect(
      await errorsOn({ kind: "multiple", correctAnswers: ["Uma"] }),
    ).toEqual([
      "Uma pergunta de resposta múltipla tem pelo menos duas respostas certas. Com uma só, escolha resposta única.",
    ])
  })

  it("refuses a question with no wrong answer", async () => {
    expect(await errorsOn({ incorrectAnswers: [] })).toEqual([
      "Inclua pelo menos uma resposta errada.",
    ])
  })

  it("refuses an answer that is both right and wrong", async () => {
    expect(
      await errorsOn({ correctAnswers: ["Sim"], incorrectAnswers: ["Sim"] }),
    ).toEqual(["Esta resposta aparece mais de uma vez: Sim"])
  })

  it("requires the question itself", async () => {
    expect(pathsOf(await validate(withQuestion({ question: undefined })))).toContain(
      `quiz.${others[0]._key}.question`,
    )
  })

  it("only knows single and multiple answers", async () => {
    expect(pathsOf(await validate(withQuestion({ kind: "text" })))).toContain(
      `quiz.${others[0]._key}.kind`,
    )
  })
})
