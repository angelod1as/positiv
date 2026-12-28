import { describe, expect, it, vi } from "vitest"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { FEEDBACK_WORDING, matchingChanges, run } from "./run"

function fakeStore() {
  return { replaceIfEqual: vi.fn(async (_id: string) => true) }
}

describe("FEEDBACK_WORDING", () => {
  it("moves every changed text to what the code now says", () => {
    for (const [key, { from, to }] of Object.entries(FEEDBACK_WORDING)) {
      expect(to).toBe(
        surveySystemCopyPage.fallback[
          key as keyof typeof surveySystemCopyPage.fallback
        ],
      )
      expect(from).toMatch(/pesquisa/i)
      expect(to).not.toMatch(/pesquisa/i)
    }
  })
})

describe("matchingChanges", () => {
  it("keeps only the fields that still hold the old text", () => {
    const document = {
      unavailable: FEEDBACK_WORDING.unavailable.from,
      notOpen: "Texto reescrito por uma pessoa da equipe.",
    }

    expect(matchingChanges(document, FEEDBACK_WORDING)).toEqual({
      unavailable: FEEDBACK_WORDING.unavailable.to,
    })
  })

  it("finds nothing to change once the texts were replaced", () => {
    const document = { unavailable: FEEDBACK_WORDING.unavailable.to }

    expect(matchingChanges(document, FEEDBACK_WORDING)).toEqual({})
  })
})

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

  it("reports what it would change and writes nothing on a dry run", async () => {
    const store = fakeStore()

    const result = await run(["--dataset", "development"], () => store)

    expect(result).toEqual({
      dryRun: true,
      changes: FEEDBACK_WORDING,
      replaced: [],
    })
    expect(store.replaceIfEqual).not.toHaveBeenCalled()
  })

  it("replaces the old texts in the published document and its draft", async () => {
    const store = fakeStore()

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(store.replaceIfEqual).toHaveBeenCalledWith(
      "postEventSurvey",
      FEEDBACK_WORDING,
    )
    expect(store.replaceIfEqual).toHaveBeenCalledWith(
      "drafts.postEventSurvey",
      FEEDBACK_WORDING,
    )
    expect(result.replaced).toEqual([
      "postEventSurvey",
      "drafts.postEventSurvey",
    ])
  })

  it("reports only the documents that exist", async () => {
    const store = fakeStore()
    store.replaceIfEqual.mockImplementation(
      async (id: string) => id === "postEventSurvey",
    )

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.replaced).toEqual(["postEventSurvey"])
  })
})
