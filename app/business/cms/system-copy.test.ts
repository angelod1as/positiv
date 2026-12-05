import { stegaEncodeSourceMap } from "@sanity/client/stega"
import { describe, expect, it } from "vitest"
import {
  fallbackSystemCopy,
  resolveSystemCopy,
  systemCopyContract,
  systemCopyQuery,
  systemCopyText,
  withValues,
} from "./system-copy"
import type { SystemCopyPage } from "./system-copy-pages"

const page = {
  documentId: "systemCopyExample",
  title: "Exemplo",
  sections: { main: { title: "Exemplo", path: "/exemplo" } },
  fallback: {
    intro: "Olá, {{nome}}.",
    notice: "Leia **com calma**.",
  },
  fields: {
    intro: {
      title: "Introdução",
      description: "No topo.",
      format: "plain",
      variables: ["nome"],
      section: "main",
    },
    notice: {
      title: "Aviso",
      description: "Embaixo.",
      format: "rich",
      variables: [],
      section: "main",
    },
  },
} as const satisfies SystemCopyPage<"intro" | "notice">

const blocks = (text: string) => [
  {
    _type: "block" as const,
    _key: "b0",
    style: "normal" as const,
    markDefs: [],
    children: [
      { _type: "span" as const, _key: "s0", text, marks: ["strong"] },
    ],
  },
]

const joined = { ...page, documentType: "exampleDocument" }

describe("systemCopyQuery", () => {
  it("reads the page's document, one projection per field", () => {
    expect(systemCopyQuery(page)).toBe(
      `*[_id == "systemCopyExample"][0]{ intro, notice }`,
    )
  })
})

describe("fallbackSystemCopy", () => {
  it("is the code text, Markdown for rich fields", () => {
    expect(fallbackSystemCopy(page)).toEqual({
      intro: { format: "plain", text: "Olá, {{nome}}." },
      notice: { format: "markdown", text: "Leia **com calma**." },
    })
  })
})

describe("resolveSystemCopy", () => {
  it("uses the published text of every valid field", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      intro: "Oi, {{ nome }}!",
      notice: blocks("Sem pressa."),
    })

    expect(copy).toEqual({
      intro: { format: "plain", text: "Oi, {{ nome }}!" },
      notice: { format: "blocks", blocks: blocks("Sem pressa.") },
    })
    expect(problems).toEqual([])
  })

  // A field that became formatted keeps its plain text until the migration
  // converts it: the blank lines its Editor wrote still split the paragraphs.
  it("reads a formatted field still saved as plain text as its paragraphs", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      intro: "Oi.",
      notice: "Primeiro parágrafo. \n\nSegundo parágrafo.",
    })

    expect(copy.notice.format).toBe("blocks")
    expect(systemCopyText(copy.notice)).toBe(
      "Primeiro parágrafo.\n\nSegundo parágrafo.",
    )
    expect(problems).toEqual([])
  })

  it("rejects a formatted field saved as blank plain text", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      intro: "Oi.",
      notice: " \n\n ",
    })

    expect(copy.notice).toEqual(fallbackSystemCopy(page).notice)
    expect(problems).toHaveLength(1)
  })

  it("falls back to code for the whole page when the document is missing", () => {
    const { copy, problems, published } = resolveSystemCopy(page, null)

    expect(copy).toEqual(fallbackSystemCopy(page))
    expect(published).toBe(false)
    expect(problems).toEqual([])
  })

  it("falls back to code only for the field that is invalid", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      intro: "   ",
      notice: blocks("Sem pressa."),
    })

    expect(copy.intro).toEqual({ format: "plain", text: "Olá, {{nome}}." })
    expect(copy.notice).toEqual({
      format: "blocks",
      blocks: blocks("Sem pressa."),
    })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("intro")
  })

  // The site keeps working on the code copy; the contract test reports the gap.
  it("falls back quietly for a text the document does not have yet", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      notice: blocks("Sem pressa."),
    })

    expect(copy.intro).toEqual(fallbackSystemCopy(page).intro)
    expect(problems).toEqual([])
  })

  // Texts can join a document that predates them, as the Escala de Likert's
  // do: until the migration writes them, the code copy is expected.
  it("falls back quietly for a text a joined document does not have yet", () => {
    const { copy, problems } = resolveSystemCopy(joined, {
      intro: null,
      notice: blocks("Sem pressa."),
    })

    expect(copy.intro).toEqual(fallbackSystemCopy(joined).intro)
    expect(problems).toEqual([])
  })

  it("rejects a variable split across formatted spans, which could not be filled", () => {
    const split = [
      {
        ...blocks("")[0],
        children: [
          { _type: "span" as const, _key: "s0", text: "Oi, {{no", marks: [] },
          { _type: "span" as const, _key: "s1", text: "me}}", marks: ["strong"] },
        ],
      },
    ]

    const withNome = {
      ...page,
      fields: {
        ...page.fields,
        notice: { ...page.fields.notice, variables: ["nome"] },
      },
    }

    expect(
      resolveSystemCopy(withNome, { intro: "Oi", notice: blocks("{{nome}}") })
        .copy.notice.format,
    ).toBe("blocks")
    expect(
      resolveSystemCopy(withNome, { intro: "Oi", notice: split }).copy.notice,
    ).toEqual(fallbackSystemCopy(withNome).notice)
  })

  it("rejects a variable the field does not declare", () => {
    const { copy, problems } = resolveSystemCopy(page, {
      intro: "Oi, {{evento}}",
      notice: blocks("Oi, {{nome}}"),
    })

    expect(copy).toEqual(fallbackSystemCopy(page))
    expect(problems).toHaveLength(2)
  })

  it("validates a draft by its clean text but keeps the stega for the overlay", () => {
    const encoded = stegaEncodeSourceMap(
      { intro: "   " },
      {
        documents: [{ _id: "systemCopyExample", _type: "systemCopyExample" }],
        paths: ["$['intro']"],
        mappings: {
          "$['intro']": {
            type: "value",
            source: { type: "documentValue", document: 0, path: 0 },
          },
        },
      },
      {
        enabled: true,
        studioUrl: "https://studio.test",
        filter: () => true,
      },
    ) as { intro: string }

    expect(encoded.intro).not.toBe("   ")
    expect(resolveSystemCopy(page, encoded).copy.intro).toEqual(
      fallbackSystemCopy(page).intro,
    )
  })
})

const longPage = {
  documentId: "systemCopyLong",
  title: "Longo",
  sections: { main: { title: "Longo", path: "/longo" } },
  fallback: { terms: "## Regras\n\n- Uma\n- Duas" },
  fields: {
    terms: {
      title: "Termos",
      description: "A página inteira.",
      format: "long",
      variables: [],
      section: "main",
    },
  },
} as const satisfies SystemCopyPage<"terms">

const longBlocks = [
  {
    _type: "block" as const,
    _key: "b0",
    style: "h2" as const,
    markDefs: [],
    children: [{ _type: "span" as const, _key: "s0", text: "Regras" }],
  },
  {
    _type: "block" as const,
    _key: "b1",
    style: "normal" as const,
    listItem: "bullet" as const,
    level: 2,
    markDefs: [],
    children: [{ _type: "span" as const, _key: "s1", text: "Uma" }],
  },
]

describe("a long text, with headings and lists", () => {
  it("falls back to its Markdown", () => {
    expect(fallbackSystemCopy(longPage)).toEqual({
      terms: { format: "markdown", text: "## Regras\n\n- Uma\n- Duas" },
    })
  })

  it("keeps the headings and lists of the published text", () => {
    const { copy, problems } = resolveSystemCopy(longPage, { terms: longBlocks })

    expect(copy.terms).toEqual({ format: "longBlocks", blocks: longBlocks })
    expect(problems).toEqual([])
  })

  it("rejects a blank text", () => {
    const blank = [{ ...longBlocks[0], children: [{ ...longBlocks[0].children[0], text: " " }] }]
    const { copy, problems } = resolveSystemCopy(longPage, { terms: blank })

    expect(copy.terms.format).toBe("markdown")
    expect(problems).toHaveLength(1)
  })

  it("is read as text with its blocks joined", () => {
    expect(systemCopyText({ format: "longBlocks", blocks: longBlocks })).toBe(
      "Regras\n\nUma",
    )
  })
})

describe("systemCopyContract", () => {
  it("accepts a fully valid document", () => {
    expect(
      systemCopyContract(page).safeParse({
        intro: "Oi",
        notice: blocks("Sem pressa."),
      }).success,
    ).toBe(true)
  })

  it("rejects a joined document whose texts are not written", () => {
    expect(
      systemCopyContract(joined).safeParse({ intro: null, notice: null })
        .success,
    ).toBe(false)
  })

  it("rejects a document of its own with a text missing", () => {
    expect(
      systemCopyContract(page).safeParse({ intro: "Oi", notice: null }).success,
    ).toBe(false)
  })

  it("rejects a document that does not exist", () => {
    expect(systemCopyContract(page).safeParse(null).success).toBe(false)
  })

  // The Escala de Likert introduction stays plain text in production until
  // likert-intro-paragraphs runs: its blank lines are its paragraphs.
  it("accepts a formatted text still saved as plain text", () => {
    expect(
      systemCopyContract(page).safeParse({
        intro: "Oi",
        notice: "Sem pressa.\n\nCom calma.",
      }).success,
    ).toBe(true)
  })

  it("rejects a document with an invalid field", () => {
    expect(
      systemCopyContract(page).safeParse({
        intro: "Oi {{x}}",
        notice: blocks("Sem pressa."),
      }).success,
    ).toBe(false)
  })
})

describe("withValues", () => {
  it("fills the variables of a plain text", () => {
    expect(
      withValues({ format: "plain", text: "Oi, {{ nome }}" }, { nome: "Ana" }),
    ).toEqual({ format: "plain", text: "Oi, Ana" })
  })

  it("fills the variables inside rich text spans", () => {
    expect(
      withValues(
        { format: "blocks", blocks: blocks("Oi, {{nome}}") },
        { nome: "Ana" },
      ),
    ).toEqual({ format: "blocks", blocks: blocks("Oi, Ana") })
  })

  it("leaves a text without variables as it is", () => {
    const value = { format: "markdown", text: "Leia **já**." } as const
    expect(withValues(value, {})).toEqual(value)
  })
})

describe("systemCopyText", () => {
  it("is the text itself for plain and Markdown copy", () => {
    expect(systemCopyText({ format: "plain", text: "Oi." })).toBe("Oi.")
    expect(systemCopyText({ format: "markdown", text: "**Oi.**" })).toBe("**Oi.**")
  })

  it("joins the paragraphs of rich text", () => {
    expect(
      systemCopyText({ format: "blocks", blocks: [...blocks("Um."), ...blocks("Dois.")] }),
    ).toBe("Um.\n\nDois.")
  })
})
