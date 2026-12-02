import { describe, expect, it } from "vitest"

import { likertAnswerSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { pathsOf } from "../../test/errors"
import { validateDocumentOf } from "../../test/validate"
import { systemCopyType, systemCopyTypes } from "./system-copy"

const page = likertAnswerSystemCopyPage

function validate(fields: Record<string, unknown>) {
  return validateDocumentOf(page.documentId, fields)
}

describe("the Responder system copy document", () => {
  it("is one document type per system copy page", () => {
    expect(systemCopyTypes.map((type) => type.name)).toContain(
      page.documentId,
    )
  })

  it("has one field per text in code, titled in Portuguese", () => {
    const type = systemCopyType(page)

    expect(
      type.fields.map((field) => ({ name: field.name, title: field.title })),
    ).toEqual(
      Object.entries(page.fields).map(([name, field]) => ({
        name,
        title: field.title,
      })),
    )
  })

  it("accepts the texts that are in code today", async () => {
    expect(await validate({ ...page.fallback })).toEqual([])
  })

  it("requires every text", async () => {
    expect(pathsOf(await validate({ ...page.fallback, answerIntro: undefined }))).toContain(
      "answerIntro",
    )
  })

  it("rejects a blank text", async () => {
    expect(pathsOf(await validate({ ...page.fallback, unavailable: "   " }))).toContain(
      "unavailable",
    )
  })

  it("rejects a variable the field does not offer", async () => {
    expect(
      pathsOf(await validate({ ...page.fallback, scaleChanged: "Mudou, {{nome}}!" })),
    ).toContain("scaleChanged")
  })

  it("draws plain texts as plain text and rich texts as formatted text", () => {
    const type = systemCopyType({
      documentId: "systemCopyExample",
      title: "Exemplo",
      slug: "exemplo",
      screens: [],
      fallback: { intro: "Oi", notice: "**Oi**" },
      fields: {
        intro: { title: "Introdução", description: "Topo.", format: "plain", variables: [] },
        notice: { title: "Aviso", description: "Fim.", format: "rich", variables: ["nome"] },
      },
    })

    expect(type.fields.map((field) => field.type)).toEqual(["text", "richText"])
    expect(type.fields[1].description).toContain("{{nome}}")
  })

  it("lists a field's variables only when it has some", () => {
    const type = systemCopyType({
      documentId: "systemCopyExample",
      title: "Exemplo",
      slug: "exemplo",
      screens: [],
      fallback: { intro: "Oi", greeting: "Oi, {{nome}}" },
      fields: {
        intro: { title: "Introdução", description: "Topo.", format: "plain", variables: [] },
        greeting: { title: "Saudação", description: "Topo.", format: "plain", variables: ["nome"] },
      },
    })

    expect(type.fields.map((field) => field.description)).toEqual([
      "Topo.",
      "Topo. Variáveis: {{nome}}.",
    ])
  })
})

describe("a rich system copy field", () => {
  it("rejects a variable split across formatted spans", async () => {
    const { richSplitProblem } = await import("./system-copy")

    expect(
      richSplitProblem([
        {
          _type: "block",
          _key: "b",
          children: [
            { _type: "span", _key: "s0", text: "Oi, {{no", marks: [] },
            { _type: "span", _key: "s1", text: "me}}", marks: ["strong"] },
          ],
        },
      ]),
    ).toContain("{{nome}}")
  })
})
