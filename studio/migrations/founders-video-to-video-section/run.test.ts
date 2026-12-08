import { describe, expect, it, vi } from "vitest"

import { run } from "./run"
import { moveFoundersVideo } from "./transform"

const founders = {
  _type: "founders",
  _key: "founders",
  title: "Quem faz a Positiv?",
  videoUrl: "https://www.youtube.com/watch?v=WIveBynr7Yc",
  videoTitle: "Vídeo de apresentação",
}

const page = (id: string, sections: Record<string, unknown>[]) => ({
  _id: id,
  _rev: `${id}-rev`,
  sections: sections as { _type: string; _key: string }[],
})

function fakeStore(pages: ReturnType<typeof page>[]) {
  return {
    pages: vi.fn(async () => pages),
    write: vi.fn(
      async (_id: string, _rev: string, _sections: unknown) => true,
    ),
  }
}

describe("run", () => {
  it.each([
    ["no arguments", []],
    ["a flag without a value", ["--dataset"]],
    ["only --no-dry-run", ["--no-dry-run"]],
  ])("refuses %s, before connecting to any dataset", async (_, args) => {
    const connect = vi.fn(() => fakeStore([]))

    await expect(run(args, connect)).rejects.toThrow(/--dataset/)
    expect(connect).not.toHaveBeenCalled()
  })

  it("reports the Pages it would change and writes nothing on a dry run", async () => {
    const store = fakeStore([page("page-home", [founders])])

    const result = await run(["--dataset", "development"], () => store)

    expect(result.dryRun).toBe(true)
    expect(result.moved).toEqual([
      { id: "page-home", sections: moveFoundersVideo([founders]) },
    ])
    expect(store.write).not.toHaveBeenCalled()
  })

  it("writes each Page, published and draft, at the revision it read", async () => {
    const store = fakeStore([
      page("page-home", [founders]),
      page("drafts.page-home", [founders]),
    ])

    await run(["--dataset", "production", "--no-dry-run"], () => store)

    expect(store.write).toHaveBeenCalledWith(
      "page-home",
      "page-home-rev",
      moveFoundersVideo([founders]),
    )
    expect(store.write).toHaveBeenCalledWith(
      "drafts.page-home",
      "drafts.page-home-rev",
      moveFoundersVideo([founders]),
    )
  })

  it("reports only the Pages it wrote, not one an Editor changed meanwhile", async () => {
    const store = fakeStore([
      page("page-home", [founders]),
      page("drafts.page-home", [founders]),
    ])
    store.write.mockImplementation(async (id: string) => id === "page-home")

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.moved.map(({ id }) => id)).toEqual(["page-home"])
    expect(result.skipped).toEqual(["drafts.page-home"])
  })

  it("leaves alone a Page with nothing to move", async () => {
    const store = fakeStore([
      page("page-sobre", [{ _type: "feedback", _key: "feedback" }]),
      page("page-home", moveFoundersVideo([founders]) ?? []),
    ])

    const result = await run(
      ["--dataset", "development", "--no-dry-run"],
      () => store,
    )

    expect(result.moved).toEqual([])
    expect(store.write).not.toHaveBeenCalled()
  })
})
