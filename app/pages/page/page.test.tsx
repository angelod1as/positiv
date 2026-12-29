import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import * as authServer from "~/business/auth/auth.server"
import { isDraftModeEnabled } from "~/business/cms/draft-mode.server"
import { loadDraftSnapshotQuery } from "~/business/cms/live-loader.server"
import type { Page } from "~/business/cms/page.schema"
import type { PagesSnapshot } from "~/business/cms/resolve-snapshot"
import { rulesCache } from "~/business/cms/rules-cache.server"
import type { Rules } from "~/business/cms/rules.schema"
import { siteSnapshotCache } from "~/business/cms/site-snapshot-cache.server"
import { whatsAppButtonCopy } from "~/copy/layout"
import { metaCopy } from "~/copy/meta"
import { getNextEvents } from "~/business/event/get-next-events.server"
import {
  headers as docHeaders,
  page as pageDocument,
  sections as docSections,
} from "~/test/page-documents"
import { pagesSnapshotFixture } from "~/test/pages-snapshot-fixture"
import { act, renderWithRouter, screen, waitFor } from "~/test/test-utils"
import type { Route } from "./+types/page"
import PageRoute, { loader, meta } from "./page"

const { captured } = vi.hoisted(() => ({
  captured: {
    onPage: undefined as ((page: unknown) => void) | undefined,
    onPages: [] as ((page: unknown) => void)[],
    overlayPageId: undefined as string | undefined,
  },
}))

// The root loader data is out of this route's reach in a unit test; today's
// design stands.
vi.mock("~/lib/hooks/use-new-design", () => ({ useNewDesign: () => false }))

vi.mock("./draft-page-route", () => ({
  DraftPageRoute: ({ onPage }: { onPage: (page: unknown) => void }) => {
    captured.onPage = onPage
    captured.onPages.push(onPage)
    return null
  },
}))

vi.mock("~/components/pages/page/overlay/overlay-provider", () => ({
  OverlayProvider: ({
    pageId,
    children,
  }: {
    pageId: string
    children: ReactNode
  }) => {
    captured.overlayPageId = pageId
    return <div data-testid="overlay-provider">{children}</div>
  },
}))

vi.mock("~/business/auth/auth.server", () => ({
  getContext: vi.fn(),
}))

vi.mock("~/business/cms/draft-mode.server", () => ({
  isDraftModeEnabled: vi.fn(),
}))

vi.mock("~/business/cms/live-loader.server", () => ({
  loadDraftSnapshotQuery: vi.fn(),
}))

vi.mock("~/business/cms/site-snapshot-cache.server", () => ({
  siteSnapshotCache: { get: vi.fn() },
}))

vi.mock("~/business/cms/rules-cache.server", () => ({
  rulesCache: { get: vi.fn() },
}))

vi.mock("~/business/event/get-next-events.server", () => ({
  getNextEvents: vi.fn(),
}))

let snapshot: PagesSnapshot

function argsFor(address: string) {
  return {
    request: new Request(`http://localhost${address}`),
    params: { "*": address.replace(/^\//, "") },
    context: {},
  } as unknown as Route.LoaderArgs
}

const homepageArgs = {
  request: new Request("http://localhost/"),
  params: {},
  context: {},
} as unknown as Route.LoaderArgs

function signedInAs(userId: string | undefined) {
  vi.mocked(authServer.getContext).mockResolvedValue({
    currentUser: userId ? { id: userId } : null,
    currentProfile: userId ? { id: `profile-${userId}` } : null,
  } as unknown as Awaited<ReturnType<typeof authServer.getContext>>)
}

function withPages(...pages: Page[]) {
  vi.mocked(siteSnapshotCache.get).mockResolvedValue({
    pages: new Map(pages.map((page) => [page.address, page])),
    siteSettings: null,
    paymentMessages: null,
  })
}

function pageAt(address: string) {
  const page = snapshot.get(address)
  if (!page) throw new Error(`No Page at ${address}`)
  return page
}

async function statusOf(promise: Promise<unknown>) {
  const thrown = await promise.then(
    () => undefined,
    (error: unknown) => error,
  )
  expect(thrown).toBeInstanceOf(Response)
  return (thrown as Response).status
}

describe("Page loader", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    snapshot = await pagesSnapshotFixture()
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: snapshot,
      siteSettings: null,
      paymentMessages: null,
    })
    vi.mocked(getNextEvents).mockResolvedValue({
      success: true,
      data: [],
      errors: [],
    })
    signedInAs(undefined)
  })

  it("returns the Page at a nested address with the login state", async () => {
    signedInAs("user-1")

    const result = await loader(argsFor("/sobre/equipe"))

    expect(result.page).toEqual(pageAt("/sobre/equipe"))
    expect(result.isLoggedIn).toBe(true)
    expect(result.draftMode).toBe(false)
  })

  it("finds the Page when the address ends with a slash", async () => {
    const result = await loader(argsFor("/sobre/"))

    expect(result.page).toEqual(pageAt("/sobre"))
  })

  it("throws a 404 for an address no Page has", async () => {
    expect(await statusOf(loader(argsFor("/nao-existe")))).toBe(404)
  })

  it("serves the Homepage from the Page at /", async () => {
    signedInAs("user-1")

    const result = await loader(homepageArgs)

    expect(result.page).toEqual(pageAt("/"))
    expect(result.isLoggedIn).toBe(true)
    await expect(result.events).resolves.toEqual([])
  })

  it("throws a 503 when there is no Page at /", async () => {
    withPages(pageAt("/sobre"))

    expect(await statusOf(loader(homepageArgs))).toBe(503)
  })

  it("starts loading the snapshot without waiting for the session", async () => {
    type Context = Awaited<ReturnType<typeof authServer.getContext>>
    let resolveContext: (context: Context) => void = () => {}
    vi.mocked(authServer.getContext).mockReturnValue(
      new Promise<Context>((resolve) => {
        resolveContext = resolve
      }),
    )

    const result = loader(homepageArgs)

    // The session stays unresolved, so the snapshot still loads without waiting
    // for it; waitFor rides out the draft-mode cookie check.
    await vi.waitFor(() => expect(siteSnapshotCache.get).toHaveBeenCalled())
    resolveContext({
      currentUser: null,
      currentProfile: null,
    } as unknown as Context)
    await result
  })

  it.each(["/assets/entry.client-abc123.js", "/admin/nada", "/api/nada"])(
    "throws a 404 for %s without loading the snapshot",
    async (address) => {
      expect(await statusOf(loader(argsFor(address)))).toBe(404)
      expect(siteSnapshotCache.get).not.toHaveBeenCalled()
    },
  )

  it("throws a 503 when the snapshot cannot be loaded on a cold start", async () => {
    vi.mocked(siteSnapshotCache.get).mockRejectedValue(
      new Error("Sanity is down"),
    )

    expect(await statusOf(loader(argsFor("/sobre")))).toBe(503)
  })

  it("streams as many events as the Page's Next Events asks for", async () => {
    const home = pageAt("/")
    withPages({
      ...home,
      address: "/agenda",
      header: pageAt("/sobre").header,
      sections: home.sections.map((section) =>
        section._type === "nextEvents" ? { ...section, count: 5 } : section,
      ),
    })
    signedInAs("user-1")

    const result = await loader(argsFor("/agenda"))

    expect(result.events).toBeInstanceOf(Promise)
    await expect(result.events).resolves.toEqual([])
    expect(getNextEvents).toHaveBeenCalledWith("profile-user-1", 5, true)
  })

  it("does not fetch events for a Page without Next Events", async () => {
    const result = await loader(argsFor("/sobre"))

    expect(result.events).toBeUndefined()
    expect(getNextEvents).not.toHaveBeenCalled()
  })

  describe("Regras Privadas", () => {
    const privateRules = docSections.rulesSection.rules as Rules["privateRules"]

    const withRulesPage = (part: string) =>
      withPages({
        ...pageAt("/sobre"),
        address: "/regras-e-acordos",
        sections: [
          { ...docSections.rulesSection, part, rules: null },
        ] as Page["sections"],
      })

    beforeEach(() => {
      vi.mocked(rulesCache.get).mockResolvedValue({
        generalRules: privateRules,
        agreements: privateRules,
        privateRules,
      })
    })

    it("reads them for a signed-in visitor on a Page with their Section", async () => {
      withRulesPage("privateRules")
      signedInAs("user-1")

      const result = await loader(argsFor("/regras-e-acordos"))

      expect(result.privateRules).toEqual(privateRules)
    })

    it("never reads them for a visitor who is not signed in", async () => {
      withRulesPage("privateRules")

      const result = await loader(argsFor("/regras-e-acordos"))

      expect(result.privateRules).toBeNull()
      expect(rulesCache.get).not.toHaveBeenCalled()
    })

    it("does not read them for a Page without their Section", async () => {
      withRulesPage("generalRules")
      signedInAs("user-1")

      const result = await loader(argsFor("/regras-e-acordos"))

      expect(result.privateRules).toBeNull()
      expect(rulesCache.get).not.toHaveBeenCalled()
    })

    it("leaves them out when the Rules cannot be read", async () => {
      withRulesPage("privateRules")
      signedInAs("user-1")
      vi.mocked(rulesCache.get).mockRejectedValue(new Error("Sanity is down"))

      const result = await loader(argsFor("/regras-e-acordos"))

      expect(result.privateRules).toBeNull()
    })
  })

  it("streams no events when they cannot be loaded", async () => {
    withPages({ ...pageAt("/"), address: "/agenda" })
    vi.mocked(getNextEvents).mockResolvedValue({
      success: false,
      data: null,
      errors: ["boom"],
    } as unknown as Awaited<ReturnType<typeof getNextEvents>>)

    const result = await loader(argsFor("/agenda"))

    await expect(result.events).resolves.toBeUndefined()
  })
})

describe("Page loader in draft mode", () => {
  const clientConfig = {
    projectId: "8ojkallk",
    dataset: "development",
    apiVersion: "2026-09-24",
  }

  function draftWith(...docs: unknown[]) {
    vi.mocked(loadDraftSnapshotQuery).mockResolvedValue({
      initial: { data: { pages: docs, siteSettings: null } },
      query: "the-snapshot-query",
      params: {},
      clientConfig,
    } as unknown as Awaited<ReturnType<typeof loadDraftSnapshotQuery>>)
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isDraftModeEnabled).mockResolvedValue(true)
    vi.mocked(getNextEvents).mockResolvedValue({
      success: true,
      data: [],
      errors: [],
    })
    signedInAs(undefined)
  })

  it("hands the component the raw initial data, query, params and config", async () => {
    draftWith(pageDocument({ address: "/sobre" }))

    const result = await loader(argsFor("/sobre"))

    expect(result.draftMode).toBe(true)
    expect(result.query).toBe("the-snapshot-query")
    expect(result.params).toEqual({})
    expect(result.clientConfig).toEqual(clientConfig)
    expect(result.initial).toBeDefined()
  })

  it("resolves the Page from the raw draft documents", async () => {
    draftWith(
      pageDocument({
        _id: "page-home",
        address: "/",
        header: [docHeaders.homepageHero],
      }),
    )

    const result = await loader(homepageArgs)

    expect(result.page.address).toBe("/")
  })

  it("reads drafts without touching the published snapshot cache", async () => {
    draftWith(pageDocument({ address: "/sobre" }))

    await loader(argsFor("/sobre"))

    expect(siteSnapshotCache.get).not.toHaveBeenCalled()
  })

  it("throws a 404 for a draft address no Page has", async () => {
    draftWith(pageDocument({ address: "/sobre" }))

    expect(await statusOf(loader(argsFor("/nao-existe")))).toBe(404)
  })

  it("degrades to the published snapshot when the draft read fails", async () => {
    vi.mocked(loadDraftSnapshotQuery).mockRejectedValue(
      new Error("402 over quota"),
    )
    const published = await pagesSnapshotFixture()
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: published,
      siteSettings: null,
      paymentMessages: null,
    })

    const result = await loader(argsFor("/sobre"))

    expect(result.draftMode).toBe(false)
    expect(result.page).toEqual(published.get("/sobre"))
  })

  it("degrades to the published snapshot when the draft data cannot be resolved", async () => {
    vi.mocked(loadDraftSnapshotQuery).mockResolvedValue({
      initial: { data: { pages: "not a list of documents" } },
      query: "the-snapshot-query",
      params: {},
      clientConfig,
    } as unknown as Awaited<ReturnType<typeof loadDraftSnapshotQuery>>)
    const published = await pagesSnapshotFixture()
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: published,
      siteSettings: null,
      paymentMessages: null,
    })

    const result = await loader(argsFor("/sobre"))

    expect(result.draftMode).toBe(false)
    expect(result.page).toEqual(published.get("/sobre"))
  })
})

describe("Page meta", () => {
  beforeEach(async () => {
    snapshot = await pagesSnapshotFixture()
  })

  function metaFor(page: Page | undefined) {
    return meta({
      data: page && { page, events: undefined, isLoggedIn: false },
    } as unknown as Route.MetaArgs)
  }

  function find(entries: ReturnType<typeof metaFor>, key: string) {
    return entries.find(
      (entry) =>
        ("property" in entry && entry.property === key) ||
        ("name" in entry && entry.name === key) ||
        ("rel" in entry && entry.rel === key) ||
        (key === "title" && "title" in entry),
    )
  }

  it("titles the Page after its own title when SEO has none", () => {
    const entries = metaFor(pageAt("/sobre"))

    expect(find(entries, "title")).toEqual({ title: "Sobre | Positiv Party" })
    expect(find(entries, "og:title")).toMatchObject({
      content: "Sobre | Positiv Party",
    })
  })

  it("prefers the SEO title", () => {
    const page = pageAt("/sobre")
    const entries = metaFor({
      ...page,
      seo: { ...page.seo, title: "Quem somos" },
    })

    expect(find(entries, "title")).toEqual({
      title: "Quem somos | Positiv Party",
    })
  })

  it("describes the Page with its SEO description", () => {
    const page = pageAt("/sobre/equipe")
    const entries = metaFor(page)

    expect(find(entries, "description")).toMatchObject({
      content: page.seo.description,
    })
    expect(find(entries, "og:description")).toMatchObject({
      content: page.seo.description,
    })
  })

  it("points the canonical URL and og:url at the Page's address", () => {
    const entries = metaFor(pageAt("/sobre/equipe"))

    expect(find(entries, "canonical")).toEqual({
      tagName: "link",
      rel: "canonical",
      href: "https://www.positivparty.com/sobre/equipe",
    })
    expect(find(entries, "og:url")).toMatchObject({
      content: "https://www.positivparty.com/sobre/equipe",
    })
  })

  it("shares the default image when the Page has none", () => {
    expect(find(metaFor(pageAt("/sobre")), "og:image")).toMatchObject({
      content: "https://www.positivparty.com/social.jpg",
    })
  })

  it("shares the Page's own SEO image", () => {
    const page = pageAt("/sobre")
    const image = {
      url: "https://cdn.sanity.io/images/test/development/abc.jpg",
      alt: "Um grupo de pessoas",
      width: 1200,
      height: 630,
    }
    const entries = metaFor({ ...page, seo: { ...page.seo, image } })

    expect(find(entries, "og:image")).toMatchObject({ content: image.url })
    expect(find(entries, "og:image:alt")).toMatchObject({ content: image.alt })
  })

  it("asks search engines not to index a Page marked noIndex", () => {
    const page = pageAt("/sobre")

    expect(find(metaFor(page), "robots")).toBeUndefined()
    expect(
      find(metaFor({ ...page, seo: { ...page.seo, noIndex: true } }), "robots"),
    ).toEqual({ name: "robots", content: "noindex" })
  })

  it("titles the Homepage after the site when SEO has no title", () => {
    const entries = metaFor(pageAt("/"))

    expect(find(entries, "title")).toEqual({ title: metaCopy.root.title })
    expect(find(entries, "og:title")).toMatchObject({
      content: metaCopy.root.title,
    })
    expect(find(entries, "canonical")).toMatchObject({
      href: "https://www.positivparty.com/",
    })
  })

  it("falls back to the site's own title and description without a Page", () => {
    const entries = metaFor(undefined)

    expect(find(entries, "title")).toEqual({ title: metaCopy.root.title })
    expect(find(entries, "description")).toMatchObject({
      content: metaCopy.root.description,
    })
  })
})

describe("Page route", () => {
  beforeEach(async () => {
    snapshot = await pagesSnapshotFixture()
    captured.onPages = []
  })

  function renderPage(page: Page) {
    const loaderData = {
      page,
      events: Promise.resolve([]),
      isLoggedIn: false,
    }
    renderWithRouter(
      <PageRoute {...({ loaderData } as unknown as Route.ComponentProps)} />,
    )
  }

  const whatsAppLink = () =>
    screen.queryByRole("link", { name: whatsAppButtonCopy.ariaLabel })

  it("offers the WhatsApp button on the Homepage", () => {
    renderPage(pageAt("/"))

    expect(whatsAppLink()).toBeInTheDocument()
  })

  it("leaves the WhatsApp button off every other Page", () => {
    renderPage(pageAt("/sobre"))

    expect(whatsAppLink()).toBeNull()
  })

  function draftLoaderData(address: string, page: Page) {
    return {
      draftMode: true,
      page,
      events: undefined,
      isLoggedIn: false,
      initial: { data: null },
      query: "the-snapshot-query",
      params: {},
      clientConfig: {
        projectId: "p",
        dataset: "d",
        apiVersion: "v",
        studioUrl: "https://positiv.sanity.studio",
      },
      address,
    }
  }

  it("wraps the draft content in the overlay provider for the active Page", () => {
    captured.overlayPageId = undefined
    const home = pageAt("/")

    renderWithRouter(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/", home),
        } as unknown as Route.ComponentProps)}
      />,
    )

    expect(screen.getByTestId("overlay-provider")).toBeInTheDocument()
    expect(captured.overlayPageId).toBe(home._id)
    expect(whatsAppLink()).toBeInTheDocument()
  })

  it("renders no overlay provider on a published Page", () => {
    renderPage(pageAt("/"))

    expect(screen.queryByTestId("overlay-provider")).toBeNull()
  })

  it("shows the loader Page in draft mode and swaps it when a live edit arrives", async () => {
    renderWithRouter(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/", pageAt("/")),
        } as unknown as Route.ComponentProps)}
      />,
    )

    expect(whatsAppLink()).toBeInTheDocument()
    await waitFor(() => expect(captured.onPage).toBeDefined())

    act(() => captured.onPage?.(pageAt("/sobre")))
    expect(whatsAppLink()).toBeNull()
  })

  it("keeps the last good live Page when a later edit fails validation", async () => {
    renderWithRouter(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/", pageAt("/")),
        } as unknown as Route.ComponentProps)}
      />,
    )
    await waitFor(() => expect(captured.onPage).toBeDefined())

    act(() => captured.onPage?.(pageAt("/sobre")))
    expect(whatsAppLink()).toBeNull()

    // A half-saved edit resolves to no Page; the last good one stays, so this
    // does not fall back to the loader's Homepage.
    act(() => captured.onPage?.(null))
    expect(whatsAppLink()).toBeNull()
  })

  it("drops a stale live Page after navigating to another address", async () => {
    const { rerender } = renderWithRouter(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/", pageAt("/")),
        } as unknown as Route.ComponentProps)}
      />,
    )
    await waitFor(() => expect(captured.onPage).toBeDefined())

    act(() => captured.onPage?.(pageAt("/sobre")))
    expect(whatsAppLink()).toBeNull()

    // Navigate to another address with the Homepage as the fresh loader Page.
    // The stale live Page belonged to "/", so it is ignored and the loader
    // Page wins.
    rerender(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/outra", pageAt("/")),
        } as unknown as Route.ComponentProps)}
      />,
    )
    expect(whatsAppLink()).toBeInTheDocument()
  })

  it("hands DraftPageRoute a stable onPage so its live effect cannot loop", async () => {
    renderWithRouter(
      <PageRoute
        {...({
          loaderData: draftLoaderData("/", pageAt("/")),
        } as unknown as Route.ComponentProps)}
      />,
    )
    await waitFor(() => expect(captured.onPage).toBeDefined())

    const first = captured.onPage
    // A live edit arrives, so PageRoute re-renders. DraftPageRoute runs its
    // effect on `[page, onPage]`; if onPage changed identity here the effect
    // would re-fire and setLive would spin. It must be the same reference.
    act(() => captured.onPage?.(pageAt("/sobre")))

    expect(captured.onPage).toBe(first)
    expect(new Set(captured.onPages).size).toBe(1)
  })
})
