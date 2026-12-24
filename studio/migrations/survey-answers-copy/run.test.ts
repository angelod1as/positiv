import { describe, expect, it, vi } from "vitest"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { SURVEY_ANSWERS_TEXTS, run } from "./run"

const texts = {
  answersTitle: surveySystemCopyPage.fallback.answersTitle,
  answersIntro: surveySystemCopyPage.fallback.answersIntro,
  answersEmpty: surveySystemCopyPage.fallback.answersEmpty,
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

  it("writes the Suas respostas texts from code", () => {
    expect(SURVEY_ANSWERS_TEXTS).toEqual(texts)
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

    expect(store.fillMissing).toHaveBeenCalledWith("postEventSurvey", texts)
    expect(store.fillMissing).toHaveBeenCalledWith(
      "drafts.postEventSurvey",
      texts,
    )
    expect(result.filled).toEqual([
      "postEventSurvey",
      "drafts.postEventSurvey",
    ])
  })

  it("reports only the documents that exist", async () => {
    const store = fakeStore()
    store.fillMissing.mockImplementation(
      async (id: string) => id === "postEventSurvey",
    )

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.filled).toEqual(["postEventSurvey"])
  })
})
