import { describe, expect, it, vi } from "vitest"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { run, type Store } from "./run"

const store = (): Store & { createIfNotExists: ReturnType<typeof vi.fn> } => ({
  createIfNotExists: vi.fn(async () => undefined),
})

describe("the post-event-survey-copy migration", () => {
  it("refuses to run without an explicit dataset", async () => {
    await expect(run([], store)).rejects.toThrow("--dataset")
  })

  it("writes nothing on a dry run", async () => {
    const target = store()

    const { dryRun, document } = await run(["--dataset", "development"], () => target)

    expect(dryRun).toBe(true)
    expect(document._id).toBe("systemCopyPostEventSurvey")
    expect(target.createIfNotExists).not.toHaveBeenCalled()
  })

  it("creates the published document only where none exists", async () => {
    const target = store()
    const connect = vi.fn(() => target)

    const { document } = await run(
      ["--dataset", "production", "--no-dry-run"],
      connect,
    )

    expect(connect).toHaveBeenCalledWith("production")
    expect(target.createIfNotExists).toHaveBeenCalledWith(document)
    expect(document).toMatchObject({
      _id: "systemCopyPostEventSurvey",
      _type: "systemCopyPostEventSurvey",
      groupNotice: surveySystemCopyPage.fallback.groupNotice,
    })
  })
})
