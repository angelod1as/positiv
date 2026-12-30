import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/load-rules.server", () => ({
  loadRules: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/application/record-rules-visit.server", () => ({
  recordRulesVisit: vi.fn(),
}))

import { recordRulesVisit } from "~/business/application/record-rules-visit.server"
import { getUserContext } from "~/business/auth/auth.server"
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
  const load = (from: Request = request) =>
    loader({ request: from, params: {} } as Route.LoaderArgs)

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    vi.mocked(loadRules).mockResolvedValue(rulesFixture)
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

  describe("the party's rules link (WEB-179)", () => {
    const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
    const profileId = "11111111-1111-4111-8111-111111111111"
    const linkRequest = (festa: string) =>
      new Request(
        `http://localhost/dashboard/regras?festa=${festa}&utm_source=whatsapp&utm_medium=grupo&utm_campaign=regras`,
      )
    const signedIn = (profile: { id: string } | null) =>
      vi.mocked(getUserContext).mockResolvedValue({
        currentProfile: profile,
      } as Awaited<ReturnType<typeof getUserContext>>)

    it("records the visit of the signed-in person for that party", async () => {
      signedIn({ id: profileId })
      const from = linkRequest(eventId)

      await expect(load(from)).resolves.toEqual({
        rules: rulesFixture,
        systemCopy,
      })
      expect(getUserContext).toHaveBeenCalledWith(from, {})
      expect(recordRulesVisit).toHaveBeenCalledWith({ profileId, eventId })
    })

    it("records nothing without the party in the link", async () => {
      await load()

      expect(recordRulesVisit).not.toHaveBeenCalled()
    })

    it("records nothing for a party that is not an id", async () => {
      signedIn({ id: profileId })

      await load(linkRequest("not-a-party"))

      expect(recordRulesVisit).not.toHaveBeenCalled()
    })

    it("records nothing for someone with no profile yet", async () => {
      signedIn(null)

      await load(linkRequest(eventId))

      expect(recordRulesVisit).not.toHaveBeenCalled()
    })

    it("still shows the Rules when the visit cannot be recorded", async () => {
      signedIn({ id: profileId })
      vi.mocked(recordRulesVisit).mockRejectedValue(new Error("db down"))

      await expect(load(linkRequest(eventId))).resolves.toEqual({
        rules: rulesFixture,
        systemCopy,
      })
    })
  })

  it("is titled Regras e Acordos", () => {
    const metaResult = meta({} as Route.MetaArgs)

    expect(metaResult).toContainEqual({
      title: "Regras e Acordos | Positiv Party",
    })
  })
})
