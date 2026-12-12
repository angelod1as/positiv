import { describe, expect, it, vi } from "vitest"

import { surveyInviteMailContent } from "../../../app/copy/emails/survey-invite"
import { run } from "./run"

function fakeStore(documents: Record<string, Record<string, unknown> | null>) {
  return {
    read: vi.fn(async (id: string) => documents[id] ?? null),
    addSurveyInvite: vi.fn(async (_id: string) => true),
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

  it("connects to the dataset it is given", async () => {
    const connect = vi.fn(() => fakeStore({}))

    await run(["--dataset", "development"], connect)

    expect(connect).toHaveBeenCalledWith("development")
  })

  it("reports what it would add and writes nothing on a dry run", async () => {
    const store = fakeStore({ emailTemplates: { paymentLink: {} } })

    const result = await run(["--dataset", "development"], () => store)

    expect(result).toEqual({ dryRun: true, added: ["emailTemplates"] })
    expect(store.addSurveyInvite).not.toHaveBeenCalled()
  })

  it("adds the baseline copy to the published singleton and its draft", async () => {
    const store = fakeStore({
      emailTemplates: { paymentLink: {} },
      "drafts.emailTemplates": { paymentLink: {} },
    })

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.added).toEqual(["emailTemplates", "drafts.emailTemplates"])
    expect(store.addSurveyInvite).toHaveBeenCalledWith(
      "emailTemplates",
      surveyInviteMailContent,
    )
    expect(store.addSurveyInvite).toHaveBeenCalledWith(
      "drafts.emailTemplates",
      surveyInviteMailContent,
    )
  })

  it("leaves alone copy an Editor already wrote, so a second run changes nothing", async () => {
    const store = fakeStore({
      emailTemplates: { surveyInvite: { subject: "Da Julia" } },
    })

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.added).toEqual([])
    expect(store.addSurveyInvite).not.toHaveBeenCalled()
  })

  it("does not report a write the store turned down", async () => {
    const store = fakeStore({ emailTemplates: {} })
    store.addSurveyInvite.mockResolvedValueOnce(false)

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.added).toEqual([])
  })
})
