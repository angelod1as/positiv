import { describe, expect, it, vi } from "vitest"

import {
  likertSystemCopyPage,
  SYSTEM_COPY_PAGES,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { likertSystemCopy } from "../../../app/copy/system/likert"
import { markdownToLongPortableText } from "../../seed/markdown"
import { validateDocumentOf } from "../../test/validate"
import { run, systemCopyDocument } from "./run"

// The Escala de Likert texts as the Studio stores them: the formatted
// introduction as blocks.
const likertTexts = {
  ...likertSystemCopy,
  answerIntro: markdownToLongPortableText(likertSystemCopy.answerIntro),
}

function fakeStore(published: Record<string, unknown> | null = null) {
  return {
    createIfNotExists: vi.fn(async () => undefined),
    fillMissing: vi.fn(async () => undefined),
    read: vi.fn(async () => published),
  }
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

describe("run", () => {
  it.each([
    ["no arguments", []],
    ["a flag without a value", ["--dataset"]],
    ["only --no-dry-run", ["--no-dry-run"]],
  ])("refuses %s, before connecting to any dataset", async (_, args) => {
    const connect = vi.fn(() => fakeStore())

    await expect(run(args, connect)).rejects.toThrow(/--dataset/)
    expect(connect).not.toHaveBeenCalled()
  })

  it("writes nothing on a dry run", async () => {
    const store = fakeStore()

    const result = await run(["--dataset", "development"], () => store)

    expect(result.dryRun).toBe(true)
    expect(result.documents.map((document) => document._id)).toEqual(
      SYSTEM_COPY_PAGES.map((page) => page.documentId),
    )
    expect(store.createIfNotExists).not.toHaveBeenCalled()
    expect(store.fillMissing).not.toHaveBeenCalled()
  })

  it("only fills in the Escala de Likert texts it lacks, published and draft, so neither the statements nor an Editor's text is touched", async () => {
    const store = fakeStore()
    const connect = vi.fn(() => store)

    await run(["--dataset", "production", "--no-dry-run"], connect, [
      likertSystemCopyPage,
    ])

    expect(connect).toHaveBeenCalledWith("production")
    expect(store.fillMissing).toHaveBeenCalledWith("likertScale", likertTexts)
    expect(store.fillMissing).toHaveBeenCalledWith(
      "drafts.likertScale",
      likertTexts,
    )
    expect(store.createIfNotExists).not.toHaveBeenCalled()
  })

  it("gives a draft the published text, so publishing it never brings back the code text over an Editor's", async () => {
    const store = fakeStore({
      ...likertTexts,
      historyIntro: "Escrito no Studio.",
    })

    await run(["--dataset", "production", "--no-dry-run"], () => store, [
      likertSystemCopyPage,
    ])

    expect(store.fillMissing).toHaveBeenLastCalledWith("drafts.likertScale", {
      ...likertTexts,
      historyIntro: "Escrito no Studio.",
    })
  })

  it("creates a page's own document only where it does not exist yet", async () => {
    const store = fakeStore()

    await run(["--dataset", "development", "--no-dry-run"], () => store, [
      ownPage,
    ])

    expect(store.createIfNotExists).toHaveBeenCalledWith(
      systemCopyDocument(ownPage),
    )
  })

  it("fills in the texts a page's own document gained since it was created, never touching the rest", async () => {
    const store = fakeStore()

    await run(["--dataset", "development", "--no-dry-run"], () => store, [
      ownPage,
    ])

    const { _id, _type, ...texts } = systemCopyDocument(ownPage)
    expect(store.fillMissing).toHaveBeenCalledWith(_id, texts)
    expect(store.fillMissing).toHaveBeenCalledWith(`drafts.${_id}`, texts)
  })
})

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

describe("the texts in code, as the migration writes them", () => {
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
