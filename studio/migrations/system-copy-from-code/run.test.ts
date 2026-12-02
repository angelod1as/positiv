import { describe, expect, it, vi } from "vitest"

import {
  likertAnswerSystemCopyPage,
  likertHistorySystemCopyPage,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { validateDocumentOf } from "../../test/validate"
import { run, systemCopyDocument } from "./run"

function fakeStore() {
  return { createIfNotExists: vi.fn(async () => undefined) }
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
    expect(result.documents.map((document) => document._id)).toEqual([
      "systemCopyLikertAnswer",
      "systemCopyLikertHistory",
    ])
    expect(store.createIfNotExists).not.toHaveBeenCalled()
  })

  it("creates each page's document only where it does not exist yet, so an Editor's text is never overwritten", async () => {
    const store = fakeStore()
    const connect = vi.fn(() => store)

    await run(["--dataset", "production", "--no-dry-run"], connect)

    expect(connect).toHaveBeenCalledWith("production")
    expect(store.createIfNotExists).toHaveBeenCalledWith(
      systemCopyDocument(likertAnswerSystemCopyPage),
    )
    expect(store.createIfNotExists).toHaveBeenCalledWith(
      systemCopyDocument(likertHistorySystemCopyPage),
    )
  })
})

describe("systemCopyDocument", () => {
  it("copies the texts in code into a document the Studio accepts", async () => {
    const document = systemCopyDocument(likertHistorySystemCopyPage)

    expect(document).toEqual({
      _id: "systemCopyLikertHistory",
      _type: "systemCopyLikertHistory",
      ...likertHistorySystemCopyPage.fallback,
    })
    const { _id, _type, ...fields } = document
    expect(_id).toBe(_type)
    expect(await validateDocumentOf(_type, fields)).toEqual([])
  })

  it("turns the Markdown of a rich text into Portable Text", () => {
    const page: SystemCopyPage<"notice"> = {
      documentId: "systemCopyExample",
      title: "Exemplo",
      slug: "exemplo",
      screens: [],
      fallback: { notice: "Leia **com calma** e [as regras](/regras)." },
      fields: {
        notice: { title: "Aviso", description: "Fim.", format: "rich", variables: [] },
      },
    }

    const { notice } = systemCopyDocument(page) as unknown as {
      notice: { style: string; children: { text: string; marks: string[] }[] }[]
    }

    expect(notice).toHaveLength(1)
    expect(notice[0].style).toBe("normal")
    expect(notice[0].children.map((span) => span.text).join("")).toBe(
      "Leia com calma e as regras.",
    )
    expect(notice[0].children[1].marks).toEqual(["strong"])
  })
})
