import { describe, expect, it, vi } from "vitest"

import { codeRulesQuiz } from "../../../app/business/cms/rules-quiz"
import { rulesQuizItems } from "../../../app/business/cms/rules-quiz-items"
import { run } from "./run"

const quiz = rulesQuizItems(codeRulesQuiz())

function fakeStore(documents: Record<string, Record<string, unknown> | null>) {
  return {
    read: vi.fn(async (id: string) => documents[id] ?? null),
    setQuiz: vi.fn(async (_id: string) => true),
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

  it("reports the quiz it would write and writes nothing on a dry run", async () => {
    const store = fakeStore({ rules: { _id: "rules" } })

    const result = await run(["--dataset", "development"], () => store)

    expect(result).toEqual({ dryRun: true, written: ["rules"], quiz })
    expect(store.setQuiz).not.toHaveBeenCalled()
  })

  it("writes the quiz in code into the published Regras and its draft", async () => {
    const store = fakeStore({
      rules: { _id: "rules" },
      "drafts.rules": { _id: "drafts.rules" },
    })

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(store.setQuiz).toHaveBeenCalledWith("rules", quiz)
    expect(store.setQuiz).toHaveBeenCalledWith("drafts.rules", quiz)
    expect(result.written).toEqual(["rules", "drafts.rules"])
  })

  it("never touches a quiz that is already there, edited or not", async () => {
    const store = fakeStore({
      rules: { _id: "rules", quiz: [{ key: "editada" }] },
      "drafts.rules": { _id: "drafts.rules", quiz: [] },
    })

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(store.setQuiz).not.toHaveBeenCalled()
    expect(result.written).toEqual([])
  })

  it("creates no Regras where there are none", async () => {
    const store = fakeStore({})

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(store.setQuiz).not.toHaveBeenCalled()
    expect(result.written).toEqual([])
  })

  it("reports only what it wrote when the quiz appeared since it read", async () => {
    const store = fakeStore({ rules: { _id: "rules" } })
    store.setQuiz.mockResolvedValue(false)

    const result = await run(
      ["--dataset", "production", "--no-dry-run"],
      () => store,
    )

    expect(result.written).toEqual([])
  })
})
