import { describe, expect, it, vi } from "vitest"

import { paragraphBlocks } from "../../../app/business/cms/paragraphs"
import { run } from "./run"

const published = "Primeiro. \n\nSegundo.\n\n"

function fakeStore(documents: Record<string, Record<string, unknown> | null>) {
  return {
    read: vi.fn(async (id: string) => documents[id] ?? null),
    setIntro: vi.fn(async (_id: string) => true),
  }
}

describe("run", () => {
  it.each([
    ["no arguments", []],
    ["a flag without a value", ["--dataset"]],
    ["only --no-dry-run", ["--no-dry-run"]],
  ])("refuses %s, before connecting to any dataset", async (_, args) => {
    const connect = vi.fn(() => fakeStore({}))

    await expect(run(args, connect)).rejects.toThrow(/--dataset/)
    expect(connect).not.toHaveBeenCalled()
  })

  it("reports the paragraphs it would write and writes nothing on a dry run", async () => {
    const store = fakeStore({ likertScale: { answerIntro: published } })

    const result = await run(["--dataset", "development"], () => store)

    expect(result.dryRun).toBe(true)
    expect(result.converted).toEqual([
      { id: "likertScale", blocks: paragraphBlocks(published) },
    ])
    expect(store.setIntro).not.toHaveBeenCalled()
  })

  it("splits the introduction into its paragraphs, published and draft", async () => {
    const store = fakeStore({
      likertScale: { answerIntro: published },
      "drafts.likertScale": { answerIntro: "Rascunho.\n\nEditado." },
    })

    await run(["--dataset", "production", "--no-dry-run"], () => store)

    expect(store.setIntro).toHaveBeenCalledWith(
      "likertScale",
      published,
      paragraphBlocks(published),
    )
    expect(store.setIntro).toHaveBeenCalledWith(
      "drafts.likertScale",
      "Rascunho.\n\nEditado.",
      paragraphBlocks("Rascunho.\n\nEditado."),
    )
  })

  it("reports only the introductions it wrote, not one an Editor changed meanwhile", async () => {
    const store = fakeStore({
      likertScale: { answerIntro: published },
      "drafts.likertScale": { answerIntro: "Rascunho." },
    })
    store.setIntro.mockImplementation(async (id: string) => id === "likertScale")

    const result = await run(["--dataset", "development", "--no-dry-run"], () => store)

    expect(result.converted.map(({ id }) => id)).toEqual(["likertScale"])
  })

  it("never touches an introduction that is already formatted, nor a missing document", async () => {
    const store = fakeStore({
      likertScale: { answerIntro: paragraphBlocks("Já formatado.") },
    })

    const result = await run(["--dataset", "development", "--no-dry-run"], () => store)

    expect(result.converted).toEqual([])
    expect(store.setIntro).not.toHaveBeenCalled()
  })
})
