import { describe, expect, it } from "vitest"

import {
  likertSystemCopyPage,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { systemCopyDocument } from "../../migrations/system-copy-from-code/run"
import { pathsOf } from "../../test/errors"
import { validateDocumentOf } from "../../test/validate"
import { systemCopyType, systemCopyTypes } from "./system-copy"

const page = likertSystemCopyPage

// The texts in code as the Studio stores them: formatted ones as blocks.
const { _id, _type, ...texts } = systemCopyDocument(page)

const statements = [
  { _type: "likertStatement", _key: "s1", key: "s1", text: "Sou de exemplo." },
]

function validate(fields: Record<string, unknown>) {
  return validateDocumentOf(page.documentId, { statements, ...fields })
}

const example = (
  fields: SystemCopyPage["fields"],
  fallback: SystemCopyPage["fallback"],
): SystemCopyPage => ({
  documentId: "systemCopyExample",
  title: "Exemplo",
  sections: {
    top: { title: "Topo", path: "/exemplo" },
    bottom: { title: "Rodapé", path: "/exemplo/fim" },
  },
  fallback,
  fields,
})

const introAndNotice = example(
  {
    intro: {
      title: "Introdução",
      description: "Topo.",
      format: "plain",
      variables: [],
      section: "top",
    },
    notice: {
      title: "Aviso",
      description: "Fim.",
      format: "rich",
      variables: ["nome"],
      section: "bottom",
    },
  },
  { intro: "Oi", notice: "**Oi**" },
)

describe("a system copy page", () => {
  it("gets a document type of its own unless its texts join another document", () => {
    expect(systemCopyTypes.map((type) => type.name)).not.toContain(
      "likertScale",
    )
    expect(systemCopyType(introAndNotice).name).toBe("systemCopyExample")
  })

  it("has one field per text in code, titled in Portuguese", () => {
    expect(
      systemCopyType(introAndNotice).fields.map((field) => ({
        name: field.name,
        title: field.title,
      })),
    ).toEqual([
      { name: "intro", title: "Introdução" },
      { name: "notice", title: "Aviso" },
    ])
  })

  it("shows each section with the address of its page", () => {
    const type = systemCopyType(introAndNotice)

    expect(type.fieldsets).toEqual([
      expect.objectContaining({
        name: "top",
        title: "Topo",
        description: "Aparece em /exemplo.",
      }),
      expect.objectContaining({
        name: "bottom",
        title: "Rodapé",
        description: "Aparece em /exemplo/fim.",
      }),
    ])
    expect(type.fields.map((field) => field.fieldset)).toEqual([
      "top",
      "bottom",
    ])
  })

  it("draws plain texts as plain text and rich texts as formatted text", () => {
    const type = systemCopyType(introAndNotice)

    expect(type.fields.map((field) => field.type)).toEqual(["text", "richText"])
    expect(type.fields[1].description).toContain("{{nome}}")
  })

  it("draws a long text as long formatted text, with headings and lists", () => {
    const type = systemCopyType(
      example(
        {
          terms: {
            title: "Termos",
            description: "A página inteira.",
            format: "long",
            variables: [],
            section: "top",
          },
        },
        { terms: "## Termos" },
      ),
    )

    expect(type.fields.map((field) => field.type)).toEqual(["longRichText"])
    expect(type.fields[0].description).toContain("Títulos, listas")
  })

  it("lists a field's variables only when it has some", () => {
    const type = systemCopyType(
      example(
        {
          intro: {
            title: "Introdução",
            description: "Topo.",
            format: "plain",
            variables: [],
            section: "top",
          },
          greeting: {
            title: "Saudação",
            description: "Topo.",
            format: "plain",
            variables: ["nome"],
            section: "top",
          },
        },
        { intro: "Oi", greeting: "Oi, {{nome}}" },
      ),
    )

    expect(type.fields.map((field) => field.description)).toEqual([
      "Topo.",
      "Topo. Variáveis: {{nome}}.",
    ])
  })
})

describe("the Escala de Likert texts", () => {
  it("accepts the texts that are in code today", async () => {
    expect(await validate({ ...texts })).toEqual([])
  })

  it("requires every text", async () => {
    expect(
      pathsOf(await validate({ ...texts, answerIntro: undefined })),
    ).toContain("answerIntro")
  })

  it("rejects a blank text", async () => {
    expect(
      pathsOf(await validate({ ...texts, empty: "   " })),
    ).toContain("empty")
  })

  it("rejects a variable the field does not offer", async () => {
    expect(
      pathsOf(await validate({ ...texts, sent: "Pronto, {{nome}}!" })),
    ).toContain("sent")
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
