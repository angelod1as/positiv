import rulesFixture from "../../../e2e/fixtures/rules.json"
import { describe, expect, it } from "vitest"
import { rulesSchema } from "./rules.schema"

const paragraph = (text: string) => [
  {
    _type: "block",
    _key: "p",
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: "s", text, marks: [] }],
  },
]

const callout = (key: string, fields: Record<string, unknown> = {}) => ({
  _type: "callout",
  _key: key,
  emoji: "👍",
  title: "Apenas SIM é SIM",
  body: paragraph("Essa é nossa regra de ouro do rolê."),
  color: "neutral",
  ...fields,
})

const valid = {
  generalRules: [callout("g1")],
  agreements: [callout("a1", { emoji: null, title: null })],
  privateRules: [callout("p1", { color: "red" })],
}

describe("rulesSchema", () => {
  it("accepts the three parts of Callouts", () => {
    expect(rulesSchema.parse(valid)).toEqual(valid)
  })

  it("accepts the e2e fixture generated from the seed", () => {
    expect(rulesSchema.parse(rulesFixture)).toEqual(rulesFixture)
  })

  // The Studio asks for at least one rule in each part; a part emptied while
  // being rewritten must not take the other two down with it.
  it.each(["generalRules", "agreements", "privateRules"])(
    "accepts an empty %s",
    (part) => {
      expect(rulesSchema.safeParse({ ...valid, [part]: [] }).success).toBe(true)
    },
  )

  // Sanity drops an array field emptied in the Studio, so it arrives as null.
  it("reads a part Sanity dropped as no rules", () => {
    expect(rulesSchema.parse({ ...valid, agreements: null })).toEqual({
      ...valid,
      agreements: [],
    })
  })

  it("rejects a rule in the old shape, a title and a text", () => {
    const rule = {
      _key: "g1",
      title: "👍 Apenas SIM é SIM 👍",
      body: paragraph("Essa é nossa regra de ouro do rolê."),
    }

    expect(
      rulesSchema.safeParse({ ...valid, generalRules: [rule] }).success,
    ).toBe(false)
  })

  it("rejects a Callout without a text", () => {
    const rules = { ...valid, agreements: [callout("a1", { body: null })] }

    expect(rulesSchema.safeParse(rules).success).toBe(false)
  })

  it("rejects a Callout with a colour the site does not draw", () => {
    const rules = { ...valid, agreements: [callout("a1", { color: "pink" })] }

    expect(rulesSchema.safeParse(rules).success).toBe(false)
  })

  it("rejects a Callout whose text holds a heading", () => {
    const body = [{ ...paragraph("Título")[0], style: "h3" }]
    const rules = { ...valid, agreements: [callout("a1", { body })] }

    expect(rulesSchema.safeParse(rules).success).toBe(false)
  })
})
