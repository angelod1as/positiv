import { describe, expect, it, vi } from "vitest"

import { paragraphs } from "../../test/portable-text"
import { run } from "./run"
import { calloutsFromRules } from "./transform"

const rule = (key: string) => ({
  _type: "rule",
  _key: key,
  title: "👍 Apenas SIM é SIM 👍",
  body: paragraphs("Essa é nossa regra de ouro do rolê."),
})

const callout = {
  _type: "callout",
  _key: "pronto",
  title: "Já é um Callout",
  body: paragraphs("Texto."),
  color: "purple",
}

function fakeStore(documents: Record<string, Record<string, unknown> | null>) {
  return {
    read: vi.fn(async (id: string) => documents[id] ?? null),
    write: vi.fn(
      async (_id: string, _rev: string, _parts: Record<string, unknown>) => true,
    ),
  }
}

const rules = {
  _rev: "r1",
  generalRules: [rule("g1")],
  agreements: [rule("a1")],
  privateRules: [rule("p1")],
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

  it("reports the Callouts it would write and writes nothing on a dry run", async () => {
    const store = fakeStore({ rules })

    const result = await run(["--dataset", "development"], () => store)

    expect(result.dryRun).toBe(true)
    expect(result.converted).toEqual([
      {
        id: "rules",
        parts: {
          generalRules: calloutsFromRules(rules.generalRules),
          agreements: calloutsFromRules(rules.agreements),
          privateRules: calloutsFromRules(rules.privateRules),
        },
      },
    ])
    expect(store.write).not.toHaveBeenCalled()
  })

  it("converts the published Rules and the draft, against the revision it read", async () => {
    const store = fakeStore({
      rules,
      "drafts.rules": { ...rules, _rev: "d1", privateRules: undefined },
    })

    await run(["--dataset", "production", "--no-dry-run"], () => store)

    expect(store.write).toHaveBeenCalledWith("rules", "r1", {
      generalRules: calloutsFromRules(rules.generalRules),
      agreements: calloutsFromRules(rules.agreements),
      privateRules: calloutsFromRules(rules.privateRules),
    })
    expect(store.write).toHaveBeenCalledWith("drafts.rules", "d1", {
      generalRules: calloutsFromRules(rules.generalRules),
      agreements: calloutsFromRules(rules.agreements),
    })
  })

  it("leaves out a part that holds only Callouts already", async () => {
    const store = fakeStore({ rules: { ...rules, agreements: [callout] } })

    await run(["--dataset", "development", "--no-dry-run"], () => store)

    expect(Object.keys(store.write.mock.calls[0][2])).toEqual([
      "generalRules",
      "privateRules",
    ])
  })

  it("writes nothing on a second run, nor for a missing document", async () => {
    const store = fakeStore({
      rules: {
        _rev: "r2",
        generalRules: [callout],
        agreements: [callout],
        privateRules: [],
      },
    })

    const result = await run(["--dataset", "development", "--no-dry-run"], () => store)

    expect(result.converted).toEqual([])
    expect(store.write).not.toHaveBeenCalled()
  })

  it("reports only the documents it wrote, not one an Editor changed meanwhile", async () => {
    const store = fakeStore({ rules, "drafts.rules": { ...rules, _rev: "d1" } })
    store.write.mockImplementation(async (id: string) => id === "rules")

    const result = await run(["--dataset", "development", "--no-dry-run"], () => store)

    expect(result.converted.map(({ id }) => id)).toEqual(["rules"])
  })
})
