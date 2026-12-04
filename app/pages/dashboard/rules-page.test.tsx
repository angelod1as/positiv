import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/load-rules.server", () => ({
  loadRules: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { loadRules } from "~/business/cms/load-rules.server"
import { rulesFixture } from "~/test/rules-documents"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { loader, meta } from "./rules-page"
import type { Route } from "./+types/rules-page"

describe("Rules page", () => {
  const systemCopy = { copy: fallbackSystemCopy(rulesSystemCopyPage), live: null }
  const request = new Request("http://localhost/dashboard/regras")
  const load = () => loader({ request } as Route.LoaderArgs)

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
  })

  it("hands the page the Rules", async () => {
    vi.mocked(loadRules).mockResolvedValue(rulesFixture)

    await expect(load()).resolves.toEqual({ rules: rulesFixture, systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(rulesSystemCopyPage, request)
  })

  it("hands the page no Rules when they cannot be loaded", async () => {
    vi.mocked(loadRules).mockResolvedValue(null)

    await expect(load()).resolves.toEqual({ rules: null, systemCopy })
  })

  it("is titled Regras e Acordos", () => {
    const metaResult = meta({} as Route.MetaArgs)

    expect(metaResult).toContainEqual({
      title: "Regras e Acordos | Positiv Party",
    })
  })
})
