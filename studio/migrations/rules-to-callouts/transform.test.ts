import { describe, expect, it } from "vitest"

import { paragraphs } from "../../test/portable-text"
import { validateDocumentOf } from "../../test/validate"
import { rulesSystemCopy } from "../../../app/copy/system/rules"
import { codeRulesQuiz } from "../../../app/business/cms/rules-quiz"
import { rulesQuizItems } from "../../../app/business/cms/rules-quiz-items"
import { markdownToLongPortableText } from "../../seed/markdown"
import { type Callout, calloutsFromRules, splitTitle } from "./transform"

const rule = (key: string, fields: Record<string, unknown> = {}) => ({
  _type: "rule",
  _key: key,
  title: "👍 Apenas SIM é SIM 👍",
  body: paragraphs("Essa é nossa regra de ouro do rolê."),
  ...fields,
})

describe("splitTitle", () => {
  it.each([
    ["👍 Apenas SIM é SIM 👍", "👍", "Apenas SIM é SIM"],
    ["⏰ Pontualidade 🕐", "⏰", "Pontualidade"],
    ["⚖️ Moderação e equilíbrio 🚫", "⚖️", "Moderação e equilíbrio"],
    ["🕺 Não somos uma balada 🪩", "🕺", "Não somos uma balada"],
    ["[Exemplo] Regra geral 1", undefined, "[Exemplo] Regra geral 1"],
    ["Sem emoji no começo 👀", undefined, "Sem emoji no começo"],
  ])("splits %j into its leading emoji and the words", (title, emoji, words) => {
    expect(splitTitle(title)).toEqual({ emoji, title: words })
  })

  it("leaves no title when the rule's title is only emojis", () => {
    expect(splitTitle("🚨 🚨")).toEqual({ emoji: "🚨", title: undefined })
  })
})

describe("calloutsFromRules", () => {
  it("turns a rule into a neutral Callout with the same key and text", () => {
    expect(calloutsFromRules([rule("sim")])).toEqual([
      {
        _type: "callout",
        _key: "sim",
        emoji: "👍",
        title: "Apenas SIM é SIM",
        body: paragraphs("Essa é nossa regra de ouro do rolê."),
        color: "neutral",
      },
    ])
  })

  it("keeps lists, and turns headings and quotes into paragraphs", () => {
    const body = [
      { ...paragraphs("Título")[0], _key: "h", style: "h3" },
      { ...paragraphs("Citação")[0], _key: "q", style: "blockquote" },
      { ...paragraphs("Item")[0], _key: "l", listItem: "bullet", level: 1 },
    ]

    const [callout] = calloutsFromRules([rule("sim", { body })])

    expect(callout.body).toEqual([
      { ...body[0], style: "normal" },
      { ...body[1], style: "normal" },
      body[2],
    ])
  })

  it("ends the rule's text with its highlight, in italics, title first", () => {
    const highlight = {
      title: "Tirar a camisinha sem avisar é crime",
      body: [
        {
          ...paragraphs("Isso tem nome: stealthing.")[0],
          children: [
            { _type: "span", _key: "s0", text: "Isso tem nome: ", marks: [] },
            { _type: "span", _key: "s1", text: "stealthing", marks: ["strong"] },
            { _type: "span", _key: "s2", text: ".", marks: ["em"] },
          ],
        },
      ],
    }

    const callouts = calloutsFromRules([
      rule("camisinha", { highlight }),
      rule("olhar"),
    ]) as Callout[]

    expect(callouts.map(({ _key }) => _key)).toEqual(["camisinha", "olhar"])
    expect(callouts[0].body.slice(1)).toEqual([
      {
        _type: "block",
        _key: "destaque-titulo",
        style: "normal",
        markDefs: [],
        children: [
          {
            _type: "span",
            _key: "destaque-titulo-s",
            text: "Tirar a camisinha sem avisar é crime",
            marks: ["em"],
          },
        ],
      },
      {
        ...highlight.body[0],
        _key: "destaque-p0",
        children: [
          { _type: "span", _key: "s0", text: "Isso tem nome: ", marks: ["em"] },
          { _type: "span", _key: "s1", text: "stealthing", marks: ["strong", "em"] },
          { _type: "span", _key: "s2", text: ".", marks: ["em"] },
        ],
      },
    ])
  })

  it("adds no title paragraph for a highlight without a title", () => {
    const highlight = { title: null, body: paragraphs("Só o texto.") }

    const [callout] = calloutsFromRules([rule("sim", { highlight })]) as Callout[]

    expect(callout.body.map((block) => block._key)).toEqual(["p0", "destaque-p0"])
  })

  it("leaves Callouts already in the list as they are", () => {
    const callout = {
      _type: "callout",
      _key: "pronto",
      emoji: "🌈",
      title: "Corpos positivos",
      body: paragraphs("Já é um Callout."),
      color: "purple",
    }

    expect(calloutsFromRules([callout, rule("sim")])[0]).toBe(callout)
  })

  it("writes Callouts the Studio accepts", async () => {
    const generalRules = calloutsFromRules([
      rule("sim", {
        highlight: { title: "Destaque", body: paragraphs("Texto.") },
      }),
    ])

    expect(
      await validateDocumentOf("rules", {
        ...rulesSystemCopy,
        rulesIntro: markdownToLongPortableText(rulesSystemCopy.rulesIntro),
        generalRules,
        agreements: calloutsFromRules([rule("a1", { title: "⏰ Pontualidade 🕐" })]),
        privateRules: calloutsFromRules([rule("p1", { title: "Sem emoji" })]),
        quiz: rulesQuizItems(codeRulesQuiz()),
      }),
    ).toEqual([])
  })
})
