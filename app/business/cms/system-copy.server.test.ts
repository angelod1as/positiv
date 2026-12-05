import { beforeEach, describe, expect, it, vi } from "vitest"
import { fallbackSystemCopy, systemCopyQuery } from "./system-copy"
import { likertSystemCopyPage } from "./system-copy-pages"
import {
  loadPublishedSystemCopy,
  loadSystemCopy,
  readSystemCopy,
  SYSTEM_COPY_TIMEOUT_MS,
} from "./system-copy.server"

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}))

vi.mock("./draft-mode.server", () => ({
  isDraftModeEnabled: vi.fn(),
}))

vi.mock("./live-loader.server", () => ({
  loadDraftQuery: vi.fn(),
}))

import { logger } from "~/lib/logger/logger.server"
import { isDraftModeEnabled } from "./draft-mode.server"
import { loadDraftQuery } from "./live-loader.server"

const page = likertSystemCopyPage
const fallback = fallbackSystemCopy(page)
const published = {
  ...fallback,
  historyIntro: { format: "plain" as const, text: "As perguntas estão em ordem aleatória." },
}

const get = vi.fn()
const request = new Request("http://localhost/conta/escala/responder")

beforeEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.mocked(isDraftModeEnabled).mockResolvedValue(false)
})

describe("readSystemCopy", () => {
  it("fetches the page's document and resolves it, warning about each invalid field", async () => {
    const fetch = vi.fn().mockResolvedValue({
      ...page.fallback,
      historyIntro: "As perguntas estão em ordem aleatória.",
      empty: "",
    })

    const copy = await readSystemCopy(page, { fetch })

    expect(fetch).toHaveBeenCalledWith(systemCopyQuery(page))
    expect(copy.historyIntro).toEqual(published.historyIntro)
    expect(copy.empty).toEqual(fallback.empty)
    expect(logger.warn).toHaveBeenCalledTimes(1)
  })
})

describe("readSystemCopy before the migration has run", () => {
  it("warns, rather than raising an error every minute, while the document is not published", async () => {
    const copy = await readSystemCopy(page, { fetch: vi.fn().mockResolvedValue(null) })

    expect(copy).toEqual(fallback)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })
})

describe("loadPublishedSystemCopy", () => {
  it("returns the cached published copy", async () => {
    get.mockResolvedValue(published)

    expect(await loadPublishedSystemCopy(page, { get })).toEqual(published)
  })

  it("shows the code copy, rather than throwing, when Sanity is down", async () => {
    get.mockRejectedValue(new Error("connect ECONNREFUSED"))

    expect(await loadPublishedSystemCopy(page, { get })).toEqual(fallback)
    expect(logger.error).toHaveBeenCalled()
  })

  it("shows the code copy, rather than waiting, when Sanity is slow", async () => {
    vi.useFakeTimers()
    get.mockReturnValue(new Promise(() => {}))

    const loaded = loadPublishedSystemCopy(page, { get })
    await vi.advanceTimersByTimeAsync(SYSTEM_COPY_TIMEOUT_MS)

    expect(await loaded).toEqual(fallback)
  })
})

describe("loadSystemCopy", () => {
  it("serves the published copy, with no live query, outside draft mode", async () => {
    get.mockResolvedValue(published)

    expect(await loadSystemCopy(page, request, { get })).toEqual({
      copy: published,
      live: null,
    })
    expect(loadDraftQuery).not.toHaveBeenCalled()
  })

  it("serves the draft and its live query in draft mode", async () => {
    vi.mocked(isDraftModeEnabled).mockResolvedValue(true)
    const live = {
      initial: {
        data: { ...page.fallback, historyIntro: "Rascunho." },
        sourceMap: undefined,
        tags: [],
      },
      query: systemCopyQuery(page),
      params: {},
      clientConfig: { apiVersion: "x", studioUrl: "https://studio.test" },
    }
    vi.mocked(loadDraftQuery).mockResolvedValue(
      live as unknown as Awaited<ReturnType<typeof loadDraftQuery>>,
    )

    const loaded = await loadSystemCopy(page, request, { get })

    expect(loadDraftQuery).toHaveBeenCalledWith(systemCopyQuery(page))
    expect(loaded.copy.historyIntro).toEqual({ format: "plain", text: "Rascunho." })
    expect(loaded.live).toEqual(live)
    expect(get).not.toHaveBeenCalled()
  })

  it("degrades to the published copy when the draft read fails", async () => {
    vi.mocked(isDraftModeEnabled).mockResolvedValue(true)
    vi.mocked(loadDraftQuery).mockRejectedValue(new Error("401"))
    get.mockResolvedValue(published)

    expect(await loadSystemCopy(page, request, { get })).toEqual({
      copy: published,
      live: null,
    })
  })
})
