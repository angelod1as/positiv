import { describe, expect, it, vi } from "vitest"

import { dashboardSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { MY_PARTIES_TEXTS, run } from "./run"

const texts = {
  myPartiesTitle: dashboardSystemCopyPage.fallback.myPartiesTitle,
  myPartiesIntro: dashboardSystemCopyPage.fallback.myPartiesIntro,
  myPartiesEmpty: dashboardSystemCopyPage.fallback.myPartiesEmpty,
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

  it("writes the Minhas festas texts from code", () => {
    expect(MY_PARTIES_TEXTS).toEqual(texts)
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

    expect(store.fillMissing).toHaveBeenCalledWith("systemCopyDashboard", texts)
    expect(store.fillMissing).toHaveBeenCalledWith(
      "drafts.systemCopyDashboard",
      texts,
    )
    expect(result.filled).toEqual([
      "systemCopyDashboard",
      "drafts.systemCopyDashboard",
    ])
  })

  it("reports only the documents that exist", async () => {
    const store = fakeStore()
    store.fillMissing.mockImplementation(
      async (id: string) => id === "systemCopyDashboard",
    )

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.filled).toEqual(["systemCopyDashboard"])
  })
})
