import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { logger } from "~/lib/logger/logger.server"
import { siteSettingsSchema } from "./business/cms/site-settings.schema"
import { siteSettingsDocument } from "./test/site-settings-documents"
import { loader } from "./root"

vi.mock("~/lib/logger/logger.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/lib/logger/logger.server")>()),
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

vi.mock("./business/cms/system-copy.server", () => ({
  loadPublishedSystemCopy: vi.fn(),
  loadSystemCopy: vi.fn(),
}))

vi.mock("./business/cms/site-snapshot-cache.server", () => ({
  siteSnapshotCache: { get: vi.fn() },
}))

vi.mock("./business/auth/auth.server", () => ({
  getContext: vi.fn(),
}))

vi.mock("remix-toast", () => ({
  getToast: vi.fn(),
  redirectWithError: vi.fn(),
  redirectWithSuccess: vi.fn(),
}))

vi.mock("./lib/request/cookies.server", () => ({
  newsCookie: { parse: vi.fn(), serialize: vi.fn() },
}))

vi.mock("./components/organisms/news-dialog/news-utils", () => ({
  NEWS_VERSION: "1",
}))

const needsEmailConfirmation = vi.hoisted(() => vi.fn())

vi.mock("./business/newsletter/email-preferences.server", () => ({
  needsEmailConfirmation,
}))

vi.mock("composable-functions", () => ({
  inputFromFormData: vi.fn(),
}))

const isDraftModeEnabled = vi.hoisted(() => vi.fn())
const loadDraftSnapshotQuery = vi.hoisted(() => vi.fn())

vi.mock("./business/cms/draft-mode.server", () => ({ isDraftModeEnabled }))
vi.mock("./business/cms/live-loader.server", () => ({ loadDraftSnapshotQuery }))

describe("root loader", () => {
  let mockGetContext: ReturnType<typeof vi.fn>
  let mockGetToast: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    const { getContext } = await import("./business/auth/auth.server")
    const { getToast } = await import("remix-toast")
    const { newsCookie } = await import("./lib/request/cookies.server")

    const { siteSnapshotCache } = await import(
      "./business/cms/site-snapshot-cache.server"
    )

    mockGetContext = vi.mocked(getContext)
    mockGetToast = vi.mocked(getToast)
    vi.mocked(newsCookie.parse).mockResolvedValue({})
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: new Map(),
      siteSettings: null,
      paymentMessages: null,
    })
    isDraftModeEnabled.mockResolvedValue(false)
    needsEmailConfirmation.mockReset()
    needsEmailConfirmation.mockResolvedValue({
      success: true,
      data: false,
      errors: [],
    })
    loadDraftSnapshotQuery.mockResolvedValue({
      initial: { data: { pages: [], siteSettings: null } },
      query: "the-snapshot-query",
      params: {},
      clientConfig: {
        projectId: "8ojkallk",
        dataset: "development",
        apiVersion: "2026-09-24",
      },
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("should propagate supabaseHeaders Set-Cookie in response when auth recovery occurs", async () => {
    const supabaseHeaders = new Headers()
    supabaseHeaders.append(
      "Set-Cookie",
      "sb-access-token=; Max-Age=0; Path=/",
    )
    supabaseHeaders.append(
      "Set-Cookie",
      "sb-refresh-token=; Max-Age=0; Path=/",
    )

    mockGetContext.mockResolvedValue({
      currentProfile: null,
      currentUser: null,
      isProdInDev: false,
      supabaseHeaders,
      supabase: {},
      host: "localhost",
    })

    const toastHeaders = new Headers()
    mockGetToast.mockResolvedValue({
      toast: null,
      headers: toastHeaders,
    })

    const request = new Request("http://localhost:5173/")
    await loader({ request, params: {} } as never)

    const setCookies = toastHeaders.getSetCookie()
    expect(setCookies).toContain("sb-access-token=; Max-Age=0; Path=/")
    expect(setCookies).toContain("sb-refresh-token=; Max-Age=0; Path=/")
  })

  it("should propagate supabaseHeaders even when user is authenticated", async () => {
    const supabaseHeaders = new Headers()
    supabaseHeaders.append(
      "Set-Cookie",
      "sb-access-token=new-token; Path=/; HttpOnly",
    )

    mockGetContext.mockResolvedValue({
      currentProfile: { id: "profile-1", basic_data_filled: true, race_color: ["white"] },
      currentUser: { id: "user-1", email: "test@test.com" },
      isProdInDev: false,
      supabaseHeaders,
      supabase: {},
      host: "localhost",
    })

    const toastHeaders = new Headers()
    mockGetToast.mockResolvedValue({
      toast: null,
      headers: toastHeaders,
    })

    const { newsCookie } = await import("./lib/request/cookies.server")
    vi.mocked(newsCookie.parse).mockResolvedValue({
      showNews: "false",
      newsVersion: "1",
    })


    const request = new Request("http://localhost:5173/")
    await loader({ request, params: {} } as never)

    const setCookies = toastHeaders.getSetCookie()
    expect(setCookies).toContain(
      "sb-access-token=new-token; Path=/; HttpOnly",
    )
  })

  it("routes a loader failure through the logger", async () => {
    const { siteSnapshotCache } = await import(
      "./business/cms/site-snapshot-cache.server"
    )
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: new Map(),
      siteSettings: null,
      paymentMessages: null,
    })
    const error = new Error("Supabase is down")
    mockGetContext.mockRejectedValue(error)

    const request = new Request("http://localhost:5173/")
    await loader({ request, params: {} } as never)

    expect(logger.error).toHaveBeenCalledWith("Root loader error", {
      error: {
        name: "Error",
        message: "Supabase is down",
        stack: expect.any(String),
      },
    })
  })

  it("does not log a redirect thrown inside the loader as a root loader error", async () => {
    const { siteSnapshotCache } = await import(
      "./business/cms/site-snapshot-cache.server"
    )
    vi.mocked(siteSnapshotCache.get).mockResolvedValue({
      pages: new Map(),
      siteSettings: null,
      paymentMessages: null,
    })
    mockGetContext.mockRejectedValue(
      new Response(null, { status: 302, headers: { Location: "/login" } }),
    )

    const request = new Request("http://localhost:5173/")
    await loader({ request, params: {} } as never)

    expect(logger.error).not.toHaveBeenCalledWith(
      "Root loader error",
      expect.anything(),
    )
  })

  describe("draft mode", () => {
    it("flags draft mode, carries the live snapshot and bypasses the published cache", async () => {
      isDraftModeEnabled.mockResolvedValue(true)
      loadDraftSnapshotQuery.mockResolvedValue({
        initial: {
          data: { pages: [], siteSettings: siteSettingsDocument() },
        },
        query: "the-snapshot-query",
        params: {},
        clientConfig: {
          projectId: "8ojkallk",
          dataset: "development",
          apiVersion: "2026-09-24",
        },
      })
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const { siteSnapshotCache } = await import(
        "./business/cms/site-snapshot-cache.server"
      )

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: {
          draftMode: boolean
          liveSnapshot: { query: string }
          siteSettings: unknown
        }
      }

      expect(result.data.draftMode).toBe(true)
      expect(result.data.liveSnapshot.query).toBe("the-snapshot-query")
      expect(result.data.siteSettings).toEqual(
        siteSettingsSchema.parse(siteSettingsDocument()),
      )
      expect(loadDraftSnapshotQuery).toHaveBeenCalled()
      expect(siteSnapshotCache.get).not.toHaveBeenCalled()
    })

    it("starts the draft read without waiting for the session", async () => {
      isDraftModeEnabled.mockResolvedValue(true)
      type Context = Record<string, unknown>
      let resolveContext: (context: Context) => void = () => {}
      mockGetContext.mockReturnValue(
        new Promise<Context>((resolve) => {
          resolveContext = resolve
        }),
      )
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/")
      const result = loader({ request, params: {} } as never)

      await vi.waitFor(() =>
        expect(loadDraftSnapshotQuery).toHaveBeenCalled(),
      )
      resolveContext({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      } as unknown as Context)
      await result
    })

    it("degrades to the published snapshot when the draft fetch fails", async () => {
      isDraftModeEnabled.mockResolvedValue(true)
      loadDraftSnapshotQuery.mockRejectedValue(new Error("402 over quota"))
      const { siteSnapshotCache } = await import(
        "./business/cms/site-snapshot-cache.server"
      )
      const siteSettings = siteSettingsSchema.parse(siteSettingsDocument())
      vi.mocked(siteSnapshotCache.get).mockResolvedValue({
        pages: new Map(),
        siteSettings,
        paymentMessages: null,
      })
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: {
          draftMode: boolean
          liveSnapshot: unknown
          siteSettings: unknown
        }
      }

      expect(result.data.draftMode).toBe(true)
      expect(result.data.liveSnapshot).toBeUndefined()
      expect(result.data.siteSettings).toEqual(siteSettings)
    })

    it("leaves draft mode off for an ordinary visitor", async () => {
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: { draftMode: boolean; liveSnapshot: unknown }
      }

      expect(result.data.draftMode).toBe(false)
      expect(result.data.liveSnapshot).toBeUndefined()
      expect(loadDraftSnapshotQuery).not.toHaveBeenCalled()
    })
  })

  describe("needsProfileUpdate", () => {
    const loadDataWithProfile = async (
      profile: Record<string, unknown> | null,
    ) => {
      mockGetContext.mockResolvedValue({
        currentProfile: profile,
        currentUser: profile ? { id: "user-1", email: "test@test.com" } : null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const { newsCookie } = await import("./lib/request/cookies.server")
      vi.mocked(newsCookie.parse).mockResolvedValue({
        showNews: "false",
        newsVersion: "1",
      })

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: {
          needsProfileUpdate: boolean
          cpfExemptionLink: string | null
          noticeCopy: unknown
        }
      }

      return result.data
    }

    const loadWithProfile = async (profile: Record<string, unknown> | null) =>
      (await loadDataWithProfile(profile)).needsProfileUpdate

    const complete = {
      id: "profile-1",
      basic_data_filled: true,
      race_color: ["Branca"],
      cpf: "111.444.777-35",
      phone: 11999998888,
      phone_is_international: false,
    }

    it("leaves a profile alone when race and CPF are both good", async () => {
      expect(await loadWithProfile(complete)).toBe(false)
    })

    it("asks for an update when the CPF fails the check digits", async () => {
      expect(await loadWithProfile({ ...complete, cpf: "11144477736" })).toBe(
        true,
      )
    })

    it("asks for an update when there is no CPF at all", async () => {
      expect(await loadWithProfile({ ...complete, cpf: null })).toBe(true)
      expect(await loadWithProfile({ ...complete, cpf: "" })).toBe(true)
    })

    it("asks no CPF of a profile an admin exempted", async () => {
      expect(
        await loadWithProfile({ ...complete, cpf: null, cpf_exempt: true }),
      ).toBe(false)
    })

    it("offers the way to ask for an exemption while the CPF is missing", async () => {
      const { cpfExemptionLink } = await loadDataWithProfile({
        ...complete,
        cpf: null,
      })

      expect(cpfExemptionLink).toMatch(/^https:\/\/wa\.me\//)
      expect(decodeURIComponent(cpfExemptionLink ?? "")).toContain(
        "ID: profile-1",
      )
    })

    it("offers no exemption to a profile whose CPF is good or already exempt", async () => {
      expect((await loadDataWithProfile(complete)).cpfExemptionLink).toBeNull()
      expect(
        (await loadDataWithProfile({ ...complete, cpf: null, cpf_exempt: true }))
          .cpfExemptionLink,
      ).toBeNull()
    })

    it("still asks an exempt profile for race and phone", async () => {
      const exempt = { ...complete, cpf: null, cpf_exempt: true }

      expect(await loadWithProfile({ ...exempt, race_color: [] })).toBe(true)
      expect(await loadWithProfile({ ...exempt, phone: null })).toBe(true)
    })

    it("still asks for an update when race or colour is missing", async () => {
      expect(await loadWithProfile({ ...complete, race_color: [] })).toBe(true)
    })

    it("asks for an update when there is no phone at all", async () => {
      expect(await loadWithProfile({ ...complete, phone: null })).toBe(true)
    })

    it("asks for an update when the phone is not a Brazilian mobile", async () => {
      expect(await loadWithProfile({ ...complete, phone: 1133334444 })).toBe(
        true,
      )
      expect(await loadWithProfile({ ...complete, phone: 1199998888 })).toBe(
        true,
      )
      expect(
        await loadWithProfile({ ...complete, phone: 351912345678 }),
      ).toBe(true)
    })

    it("leaves alone a foreign phone flagged international", async () => {
      expect(
        await loadWithProfile({
          ...complete,
          phone: 351912345678,
          phone_is_international: true,
        }),
      ).toBe(false)
    })

    it("asks nothing of a visitor with no profile", async () => {
      expect(await loadWithProfile(null)).toBe(false)
    })

    it("reads the notice's published text only when it is due", async () => {
      const { loadPublishedSystemCopy } = await import(
        "./business/cms/system-copy.server"
      )
      const { sharedSystemCopyPage } = await import(
        "./business/cms/system-copy-pages"
      )
      const published = { profileUpdate: { format: "plain", text: "Studio" } }
      vi.mocked(loadPublishedSystemCopy).mockResolvedValue(published as never)

      expect((await loadDataWithProfile(complete)).noticeCopy).toBeNull()
      expect(loadPublishedSystemCopy).not.toHaveBeenCalled()

      expect(
        (await loadDataWithProfile({ ...complete, phone: null })).noticeCopy,
      ).toBe(published)
      expect(loadPublishedSystemCopy).toHaveBeenCalledWith(sharedSystemCopyPage)
    })
  })

  describe("needsEmailConfirmation", () => {
    const load = async (profile: Record<string, unknown> | null) => {
      mockGetContext.mockResolvedValue({
        currentProfile: profile,
        currentUser: profile ? { id: "user-1", email: "test@test.com" } : null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: { needsEmailConfirmation: boolean }
      }
      return result.data.needsEmailConfirmation
    }

    it("asks a logged-in person who never confirmed their email choices", async () => {
      needsEmailConfirmation.mockResolvedValue({
        success: true,
        data: true,
        errors: [],
      })

      expect(await load({ id: "profile-1" })).toBe(true)
      expect(needsEmailConfirmation).toHaveBeenCalledWith("profile-1")
    })

    it("leaves alone someone who already confirmed", async () => {
      expect(await load({ id: "profile-1" })).toBe(false)
    })

    it("asks nothing when the check itself fails, and says so in the log", async () => {
      needsEmailConfirmation.mockResolvedValue({
        success: false,
        errors: [new Error("db down")],
      })

      expect(await load({ id: "profile-1" })).toBe(false)
      expect(logger.error).toHaveBeenCalledWith(
        "Could not tell whether the email choices are confirmed",
        { errors: ["db down"] },
      )
    })

    it("asks nothing of a visitor with no profile", async () => {
      expect(await load(null)).toBe(false)
      expect(needsEmailConfirmation).not.toHaveBeenCalled()
    })
  })

  describe("measured", () => {
    const load = async (profile: Record<string, unknown> | null) => {
      mockGetContext.mockResolvedValue({
        currentProfile: profile,
        currentUser: profile ? { id: "user-1", email: "test@test.com" } : null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/")
      const result = (await loader({ request, params: {} } as never)) as {
        data: { measured: boolean }
      }
      return result.data.measured
    }

    it("never measures someone who enters the admin area", async () => {
      expect(
        await load({ id: "profile-1", permissions: ["admin.panel"] }),
      ).toBe(false)
    })

    it("measures a staff member like any participant", async () => {
      expect(
        await load({
          id: "profile-1",
          permissions: ["events.apply_direct", "events.apply_as_staff"],
        }),
      ).toBe(true)
    })

    it("measures a participant and a visitor", async () => {
      expect(await load({ id: "profile-1", permissions: [] })).toBe(true)
      expect(await load(null)).toBe(true)
    })
  })

  describe("age gate", () => {
    const loadAgeGate = async (
      user: { id: string } | null,
      cookie?: string,
    ) => {
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: user,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/sobre", {
        headers: cookie ? { Cookie: cookie } : {},
      })
      const result = (await loader({ request, params: {} } as never)) as {
        data: { ageConfirmed: boolean; ageGateCopy: unknown }
      }
      return result.data
    }

    it("reads the question's texts, draft included, for a visitor who has not answered", async () => {
      const { loadSystemCopy } = await import(
        "./business/cms/system-copy.server"
      )
      const { sharedSystemCopyPage } = await import(
        "./business/cms/system-copy-pages"
      )
      const loaded = { copy: { ageGateTitle: "x" }, live: null }
      vi.mocked(loadSystemCopy).mockResolvedValue(loaded as never)

      const data = await loadAgeGate(null)

      expect(data.ageConfirmed).toBe(false)
      expect(data.ageGateCopy).toBe(loaded)
      expect(loadSystemCopy).toHaveBeenCalledWith(
        sharedSystemCopyPage,
        expect.any(Request),
      )
    })

    it("remembers a yes given earlier in the session, and reads no texts", async () => {
      const { loadSystemCopy } = await import(
        "./business/cms/system-copy.server"
      )

      const data = await loadAgeGate(null, "maior-de-18=sim")

      expect(data.ageConfirmed).toBe(true)
      expect(data.ageGateCopy).toBeNull()
      expect(loadSystemCopy).not.toHaveBeenCalled()
    })

    it("reads no texts for someone signed in", async () => {
      const { loadSystemCopy } = await import(
        "./business/cms/system-copy.server"
      )

      const data = await loadAgeGate({ id: "user-1" })

      expect(data.ageGateCopy).toBeNull()
      expect(loadSystemCopy).not.toHaveBeenCalled()
    })

    it("still knows the answer when the session cannot be read", async () => {
      mockGetContext.mockRejectedValue(new Error("boom"))
      const request = new Request("http://localhost:5173/", {
        headers: { Cookie: "maior-de-18=sim" },
      })

      const result = (await loader({ request, params: {} } as never)) as {
        data: { ageConfirmed: boolean; ageGateCopy: unknown }
      }

      expect(result.data.ageConfirmed).toBe(true)
      expect(result.data.ageGateCopy).toBeNull()
    })
  })

  describe("Site Settings", () => {
    const siteSettings = siteSettingsSchema.parse(siteSettingsDocument())
    const profile = { id: "profile-1", race_color: ["Branca"] }

    async function load() {
      mockGetContext.mockResolvedValue({
        currentProfile: profile,
        currentUser: { id: "user-1", email: "test@test.com" },
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/dashboard")
      const result = (await loader({ request, params: {} } as never)) as {
        data: {
          siteSettings: unknown
          editorialSystemUnavailable: unknown
          currentProfile: unknown
        }
      }
      return result.data
    }

    it("hands every page the Site Settings", async () => {
      const { siteSnapshotCache } = await import(
        "./business/cms/site-snapshot-cache.server"
      )
      vi.mocked(siteSnapshotCache.get).mockResolvedValue({
        pages: new Map(),
        siteSettings,
        paymentMessages: null,
      })

      const data = await load()

      expect(data.siteSettings).toEqual(siteSettings)
      expect(data.editorialSystemUnavailable).toBe(false)
    })

    it("still loads a Platform page, with no Site Settings, when Sanity is unreachable", async () => {
      const { siteSnapshotCache } = await import(
        "./business/cms/site-snapshot-cache.server"
      )
      vi.mocked(siteSnapshotCache.get).mockRejectedValue(
        new Error("connect ECONNREFUSED"),
      )

      const data = await load()

      expect(data.siteSettings).toBeNull()
      expect(data.editorialSystemUnavailable).toBe(true)
      expect(data.currentProfile).toEqual(profile)
    })

    it("still hands out the Site Settings when the session cannot be read", async () => {
      const { siteSnapshotCache } = await import(
        "./business/cms/site-snapshot-cache.server"
      )
      vi.mocked(siteSnapshotCache.get).mockResolvedValue({
        pages: new Map(),
        siteSettings,
        paymentMessages: null,
      })
      mockGetContext.mockRejectedValue(new Error("Supabase is down"))
      const request = new Request("http://localhost:5173/")

      const result = (await loader({ request, params: {} } as never)) as {
        data: { siteSettings: unknown; editorialSystemUnavailable: unknown }
      }

      expect(result.data.siteSettings).toEqual(siteSettings)
      expect(result.data.editorialSystemUnavailable).toBe(false)
    })
  })

  describe("new design key", () => {
    async function load(url: string, cookie?: string) {
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      const headers = new Headers()
      mockGetToast.mockResolvedValue({ toast: null, headers })

      const request = new Request(url, {
        headers: cookie ? { Cookie: cookie } : {},
      })
      const result = (await loader({ request, params: {} } as never)) as {
        data: { newDesign: boolean }
      }
      return { newDesign: result.data.newDesign, setCookies: headers.getSetCookie() }
    }

    it("keeps the current design for a visitor without the key", async () => {
      const { newDesign, setCookies } = await load("http://localhost:5173/")

      expect(newDesign).toBe(false)
      expect(setCookies.join()).not.toContain("new-design=")
    })

    it("turns the new design on from the link and stores the choice", async () => {
      const { newDesign, setCookies } = await load(
        "http://localhost:5173/eventos?new_design=true",
      )

      expect(newDesign).toBe(true)
      expect(setCookies.join()).toContain("new-design=")
    })

    it("turns the new design off from the link and clears the choice", async () => {
      const { newDesign, setCookies } = await load(
        "http://localhost:5173/?new_design=false",
      )

      expect(newDesign).toBe(false)
      expect(setCookies.find((c) => c.startsWith("new-design="))).toContain(
        "Max-Age=0",
      )
    })

    it("still stores the choice when the session cannot be read", async () => {
      mockGetContext.mockRejectedValue(new Error("Supabase is down"))
      const request = new Request("http://localhost:5173/?new_design=true")

      const result = (await loader({ request, params: {} } as never)) as {
        data: { newDesign: boolean }
        init: { headers: Headers }
      }

      expect(result.data.newDesign).toBe(true)
      expect(
        new Headers(result.init.headers).get("Set-Cookie"),
      ).toContain("new-design=")
    })
  })

  describe("light or dark choice", () => {
    async function loadTheme(cookie?: string) {
      mockGetContext.mockResolvedValue({
        currentProfile: null,
        currentUser: null,
        isProdInDev: false,
        supabaseHeaders: new Headers(),
        supabase: {},
        host: "localhost",
      })
      mockGetToast.mockResolvedValue({ toast: null, headers: new Headers() })

      const request = new Request("http://localhost:5173/", {
        headers: cookie ? { Cookie: cookie } : {},
      })
      const result = (await loader({ request, params: {} } as never)) as {
        data: { theme: unknown }
      }
      return result.data.theme
    }

    it("hands the page the remembered choice", async () => {
      expect(await loadTheme("theme=dark")).toBe("dark")
    })

    it("leaves the theme to the system without a choice", async () => {
      expect(await loadTheme()).toBeNull()
    })

    it("still hands the choice when the session cannot be read", async () => {
      mockGetContext.mockRejectedValue(new Error("Supabase is down"))
      const request = new Request("http://localhost:5173/", {
        headers: { Cookie: "theme=light" },
      })

      const result = (await loader({ request, params: {} } as never)) as {
        data: { theme: unknown }
      }

      expect(result.data.theme).toBe("light")
    })
  })
})
