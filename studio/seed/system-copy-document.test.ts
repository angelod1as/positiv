import { describe, expect, it } from "vitest"

import {
  likertSystemCopyPage,
  SYSTEM_COPY_PAGES,
  type SystemCopyPage,
} from "../../app/business/cms/system-copy-pages"
import { likertSystemCopy } from "../../app/copy/system/likert"
import { validateDocumentOf } from "../test/validate"
import { markdownToLongPortableText } from "./markdown"
import { systemCopyDocument } from "./system-copy-document"

// The Escala de Likert texts as the Studio stores them: the formatted
// introduction as blocks.
const likertTexts = {
  ...likertSystemCopy,
  answerIntro: markdownToLongPortableText(likertSystemCopy.answerIntro),
}

const ownPage: SystemCopyPage<"notice"> = {
  documentId: "systemCopyExample",
  title: "Exemplo",
  sections: { main: { title: "Exemplo", path: "/exemplo" } },
  fallback: { notice: "Leia **com calma** e [as regras](/regras)." },
  fields: {
    notice: {
      title: "Aviso",
      description: "Fim.",
      format: "rich",
      variables: [],
      section: "main",
    },
  },
}

describe("systemCopyDocument", () => {
  it("copies the texts in code into a document the Studio accepts", async () => {
    const document = systemCopyDocument(likertSystemCopyPage)

    expect(document).toEqual({
      _id: "likertScale",
      _type: "likertScale",
      ...likertTexts,
    })
    const { _type, ...fields } = document
    const statements = [
      { _type: "likertStatement", _key: "s1", key: "s1", text: "Exemplo." },
    ]
    expect(
      await validateDocumentOf(_type, { ...fields, statements }),
    ).toEqual([])
  })

  it("turns the Markdown of a rich text into Portable Text", () => {
    const { notice } = systemCopyDocument(ownPage) as unknown as {
      notice: { style: string; children: { text: string; marks: string[] }[] }[]
    }

    expect(notice).toHaveLength(1)
    expect(notice[0].style).toBe("normal")
    expect(notice[0].children.map((span) => span.text).join("")).toBe(
      "Leia com calma e as regras.",
    )
    expect(notice[0].children[1].marks).toEqual(["strong"])
  })

  it("keeps the headings and lists of a long text", () => {
    const longPage: SystemCopyPage<"terms"> = {
      ...ownPage,
      fallback: { terms: "## Reembolso\n\n- Metade" },
      fields: {
        terms: { ...ownPage.fields.notice, format: "long" },
      },
    }
    const { terms } = systemCopyDocument(longPage) as unknown as {
      terms: { style: string; listItem?: string }[]
    }

    expect(terms).toMatchObject([
      { style: "h2" },
      { style: "normal", listItem: "bullet" },
    ])
  })
})

describe("the texts in code, as the seed writes them", () => {
  it("leave no Markdown marker behind in a formatted text", () => {
    const leftovers = SYSTEM_COPY_PAGES.flatMap((page) =>
      Object.entries(page.fields)
        .filter(([, field]) => field.format !== "plain")
        .flatMap(([key]) => {
          const blocks = systemCopyDocument(page)[key] as {
            children: { text: string }[]
          }[]
          const text = blocks
            .flatMap((block) => block.children.map((span) => span.text))
            .join("\n")
          return /\*\*|\]\(|(^|\s)_\S|\S_(\s|$)|(^|\n)#|(^|\n)- /.test(text)
            ? [`${page.title} ${key}`]
            : []
        }),
    )

    expect(leftovers).toEqual([])
  })
})
