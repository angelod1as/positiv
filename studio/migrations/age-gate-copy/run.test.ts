import { describe, expect, it, vi } from "vitest"

import { sharedSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { markdownToLongPortableText } from "../../seed/markdown"
import { AGE_GATE_TEXTS, run } from "./run"

const texts = {
  ageGateTitle: sharedSystemCopyPage.fallback.ageGateTitle,
  ageGateQuestion: markdownToLongPortableText(
    sharedSystemCopyPage.fallback.ageGateQuestion,
  ),
}

function fakeStore() {
  return { fillMissing: vi.fn(async (_id: string) => true) }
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

  it("writes the age question's texts from code, the question as formatted text", () => {
    expect(AGE_GATE_TEXTS).toEqual(texts)
  })

  it("reports what it would write and writes nothing on a dry run", async () => {
    const store = fakeStore()

    const result = await run(["--dataset", "development"], () => store)

    expect(result).toEqual({ dryRun: true, texts, filled: [] })
    expect(store.fillMissing).not.toHaveBeenCalled()
  })

  it("fills in the texts the published document and its draft lack", async () => {
    const store = fakeStore()

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(store.fillMissing).toHaveBeenCalledWith("systemCopyShared", texts)
    expect(store.fillMissing).toHaveBeenCalledWith(
      "drafts.systemCopyShared",
      texts,
    )
    expect(result.filled).toEqual(["systemCopyShared", "drafts.systemCopyShared"])
  })

  it("reports only the documents that exist", async () => {
    const store = fakeStore()
    store.fillMissing.mockImplementation(
      async (id: string) => id === "systemCopyShared",
    )

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.filled).toEqual(["systemCopyShared"])
  })
})
