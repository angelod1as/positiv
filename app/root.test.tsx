import { afterEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { render, renderWithRouter, screen, waitFor } from "~/test/test-utils"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"
import type { Route } from "./+types/root"

vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router")
  return {
    ...actual,
    Meta: () => null,
    Links: () => null,
    ScrollRestoration: () => null,
    Scripts: () => null,
  }
})

vi.mock("sonner", () => ({
  Toaster: () => null,
}))

vi.mock("~/components/atoms/global-loading/global-loading", () => ({
  GlobalLoading: () => null,
}))

vi.mock("~/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}))

vi.mock("~/components/organisms/header/header", () => ({
  Header: ({
    navigation,
    mainNavigation,
    newDesign,
    theme,
  }: {
    navigation?: Array<{ label?: string }>
    mainNavigation?: Array<{ label?: string }>
    newDesign?: boolean
    theme?: string | null
  }) => (
    <div
      data-testid="chrome"
      data-new-design={String(Boolean(newDesign))}
      data-main={mainNavigation?.[0]?.label ?? "NONE"}
      data-theme-choice={theme ?? "NONE"}
    >
      {navigation?.[0]?.label ?? "NONE"}
    </div>
  ),
}))
vi.mock("~/components/organisms/footer/footer", () => ({ Footer: () => null }))
vi.mock(
  "~/components/organisms/profile-update-guard/profile-update-guard",
  () => ({ ProfileUpdateGuard: () => null }),
)
const ageGateProps = vi.hoisted(() => ({ last: undefined as unknown }))
vi.mock("~/components/organisms/age-gate/age-gate", () => ({
  AgeGate: (props: unknown) => {
    ageGateProps.last = props
    return null
  },
}))
vi.mock("~/components/organisms/newsletter-subscription-modal", () => ({
  NewsletterSubscriptionModal: () => null,
}))

vi.mock("./components/pages/root/visual-editing", () => ({
  VisualEditing: () => <div data-testid="visual-editing" />,
}))

const liveControl = vi.hoisted(() => ({
  report: false,
  value: undefined as unknown,
}))
vi.mock("./components/pages/root/live-app-shell", async () => {
  const { useEffect } = await import("react")
  return {
    LiveAppShell: ({
      onSiteSettings,
    }: {
      onSiteSettings: (value: unknown) => void
    }) => {
      useEffect(() => {
        if (liveControl.report) onSiteSettings(liveControl.value)
      }, [onSiteSettings])
      return null
    },
  }
})

const { ENV } = vi.hoisted(() => ({ ENV: {} as Record<string, unknown> }))
vi.mock("varlock/env", () => ({ ENV }))

describe("Layout", () => {
  async function renderLayout(path: string, rootData?: unknown) {
    vi.resetModules()
    const { createMemoryRouter, RouterProvider } = await import(
      "react-router"
    )
    const { Layout } = await import("./root")
    const router = createMemoryRouter(
      [
        {
          id: "root",
          path: "*",
          element: (
            <Layout>
              <div>Test Content</div>
            </Layout>
          ),
        },
      ],
      {
        initialEntries: [path],
        hydrationData: { loaderData: { root: rootData } },
      },
    )

    return new DOMParser().parseFromString(
      renderToStaticMarkup(<RouterProvider router={router} />),
      "text/html",
    )
  }

  describe("Umami Analytics Script", () => {
    it("should render Umami script when VITE_UMAMI_WEBSITE_ID is set", { timeout: 30000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
      ENV.VITE_UMAMI_URL = "https://umami.example.com"

      const document = await renderLayout("/eventos")

      const umamiScript = document.querySelector(
        'script[data-website-id="test-website-id-123"]',
      )
      expect(umamiScript).not.toBeNull()
      expect(umamiScript?.getAttribute("src")).toBe(
        "https://umami.example.com/script.js",
      )
      expect(umamiScript?.hasAttribute("defer")).toBe(true)
    })

    it("hands Umami the hook that refuses to send from admin pages", { timeout: 15000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
      ENV.VITE_UMAMI_URL = "https://umami.example.com"

      const document = await renderLayout("/eventos")
      const scripts = Array.from(document.querySelectorAll("head script"))
      const umamiAt = scripts.findIndex((script) =>
        script.hasAttribute("data-website-id"),
      )
      const hookAt = scripts.findIndex((script) =>
        script.textContent?.includes("window.umamiBeforeSend"),
      )

      expect(scripts[umamiAt]?.getAttribute("data-before-send")).toBe(
        "umamiBeforeSend",
      )
      expect(hookAt).toBeGreaterThanOrEqual(0)
      expect(hookAt).toBeLessThan(umamiAt)
    })

    it("renders the loader that adds Umami's recorder for replays and heatmaps", { timeout: 15000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
      ENV.VITE_UMAMI_URL = "https://umami.example.com"

      const document = await renderLayout("/eventos")
      const loader = Array.from(document.querySelectorAll("head script")).find(
        (script) => script.textContent?.includes("/recorder.js"),
      )

      expect(loader?.textContent).toContain(
        '"https://umami.example.com/recorder.js"',
      )
      expect(loader?.textContent).toContain('"test-website-id-123"')
    })

    it("should not render Umami script when VITE_UMAMI_WEBSITE_ID is not set", { timeout: 15000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = ""
      ENV.VITE_UMAMI_URL = ""

      const document = await renderLayout("/eventos")

      const umamiScript = document.querySelector("script[data-website-id]")
      expect(umamiScript).toBeNull()
    })

    it.each(["/admin", "/admin/eventos/123"])(
      "does not render Umami script on the admin page %s",
      { timeout: 15000 },
      async (path) => {
        ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
        ENV.VITE_UMAMI_URL = "https://umami.example.com"

        const document = await renderLayout(path)

        expect(document.querySelector("script[data-website-id]")).toBeNull()
        expect(document.head.innerHTML).not.toContain("/recorder.js")
      },
    )

    it("renders no Umami script at all for the team, on any page", { timeout: 15000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
      ENV.VITE_UMAMI_URL = "https://umami.example.com"

      const document = await renderLayout("/", { measured: false })

      expect(document.querySelector("script[data-website-id]")).toBeNull()
      expect(document.head.innerHTML).not.toContain("/recorder.js")
      expect(document.head.innerHTML).not.toContain("umamiBeforeSend")
    })

    it("renders Umami script on a page whose path only starts like admin", { timeout: 15000 }, async () => {
      ENV.VITE_UMAMI_WEBSITE_ID = "test-website-id-123"
      ENV.VITE_UMAMI_URL = "https://umami.example.com"

      const document = await renderLayout("/administracao-de-eventos")

      expect(document.querySelector("script[data-website-id]")).not.toBeNull()
    })
  })

  describe("New design key", () => {
    it("marks the page for the new design when the key is on", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos", { newDesign: true })

      expect(document.documentElement.getAttribute("data-design")).toBe("new")
    })

    it("leaves the page as it is today when the key is off", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos", { newDesign: false })

      expect(document.documentElement.hasAttribute("data-design")).toBe(false)
    })

    it("leaves the page as it is today without loader data", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos")

      expect(document.documentElement.hasAttribute("data-design")).toBe(false)
    })

    it.each(["/admin", "/admin/eventos/123"])(
      "never marks the admin page %s, even with the key on",
      { timeout: 15000 },
      async (path) => {
        const document = await renderLayout(path, { newDesign: true })

        expect(document.documentElement.hasAttribute("data-design")).toBe(false)
      },
    )
  })

  describe("Light and dark", () => {
    it("keeps today's design light, whatever the choice", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos", {
        newDesign: false,
        theme: "dark",
      })

      expect(document.documentElement.getAttribute("data-theme")).toBe("light")
      expect(
        document.querySelector('meta[name="color-scheme"]')?.getAttribute("content"),
      ).toBe("only light")
    })

    it("lets the new design follow the system without a choice", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos", {
        newDesign: true,
        theme: null,
      })

      expect(document.documentElement.hasAttribute("data-theme")).toBe(false)
      expect(
        document.querySelector('meta[name="color-scheme"]')?.getAttribute("content"),
      ).toBe("light dark")
    })

    it("renders the new design's chosen theme on the first paint", { timeout: 15000 }, async () => {
      const document = await renderLayout("/eventos", {
        newDesign: true,
        theme: "dark",
      })

      expect(document.documentElement.getAttribute("data-theme")).toBe("dark")
    })

    it("keeps the admin light even with the new design on", { timeout: 15000 }, async () => {
      const document = await renderLayout("/admin", {
        newDesign: true,
        theme: "dark",
      })

      expect(document.documentElement.getAttribute("data-theme")).toBe("light")
    })
  })
})

describe("App measurement", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, UMAMI_UNMEASURED)
  })

  it("silences Umami for the team once the app mounts", { timeout: 15000 }, async () => {
    vi.resetModules()
    const { default: App } = await import("./root")

    renderWithRouter(
      <App
        {...({
          loaderData: { measured: false, siteSettings: null },
        } as Route.ComponentProps)}
      />,
    )

    expect(
      (window as unknown as Record<string, unknown>)[UMAMI_UNMEASURED],
    ).toBe(true)
  })
})

describe("App visual editing", () => {
  async function renderApp(draftMode: boolean) {
    vi.resetModules()
    const { default: App } = await import("./root")
    const liveSnapshot = draftMode
      ? {
          initial: { data: null },
          query: "the-snapshot-query",
          params: {},
          clientConfig: {
            projectId: "8ojkallk",
            dataset: "development",
            apiVersion: "2026-09-24",
          },
        }
      : undefined
    renderWithRouter(
      <App
        {...({
          loaderData: { draftMode, liveSnapshot, siteSettings: null },
        } as Route.ComponentProps)}
      />,
    )
  }

  it("mounts the visual editing runtime in draft mode", { timeout: 15000 }, async () => {
    await renderApp(true)

    expect(await screen.findByTestId("visual-editing")).toBeInTheDocument()
  })

  it("never mounts the visual editing runtime for a visitor", { timeout: 15000 }, async () => {
    await renderApp(false)

    expect(screen.queryByTestId("visual-editing")).not.toBeInTheDocument()
  })
})

describe("App live Site Settings", () => {
  const snapshot = {
    initial: { data: null },
    query: "the-snapshot-query",
    params: {},
    clientConfig: {
      projectId: "8ojkallk",
      dataset: "development",
      apiVersion: "2026-09-24",
    },
  }
  const loaderBase = { siteSettings: { navigation: [{ label: "LOADER" }] } }

  async function renderLive(options: {
    liveSnapshot: unknown
    report: boolean
    value?: unknown
  }) {
    liveControl.report = options.report
    liveControl.value = options.value
    vi.resetModules()
    const { default: App } = await import("./root")
    const result = renderWithRouter(
      <App
        {...({
          loaderData: {
            draftMode: true,
            liveSnapshot: options.liveSnapshot,
            ...loaderBase,
          },
        } as Route.ComponentProps)}
      />,
    )
    return { App, result }
  }

  it("swaps in the live Site Settings reported through onSiteSettings", { timeout: 15000 }, async () => {
    await renderLive({
      liveSnapshot: snapshot,
      report: true,
      value: { navigation: [{ label: "LIVE" }] },
    })

    expect(await screen.findByText("LIVE")).toBeInTheDocument()
  })

  it("shows the loader Site Settings until a live value arrives", { timeout: 15000 }, async () => {
    await renderLive({ liveSnapshot: snapshot, report: false })

    expect(await screen.findByText("LOADER")).toBeInTheDocument()
  })

  it("treats a live empty document as blank chrome, distinct from no value yet", { timeout: 15000 }, async () => {
    await renderLive({ liveSnapshot: snapshot, report: true, value: null })

    expect(await screen.findByText("NONE")).toBeInTheDocument()
  })

  it("reverts to the loader Site Settings when the live snapshot goes away", { timeout: 15000 }, async () => {
    const { App, result } = await renderLive({
      liveSnapshot: snapshot,
      report: true,
      value: { navigation: [{ label: "LIVE" }] },
    })
    expect(await screen.findByText("LIVE")).toBeInTheDocument()

    result.rerender(
      <App
        {...({
          loaderData: {
            draftMode: true,
            liveSnapshot: undefined,
            ...loaderBase,
          },
        } as Route.ComponentProps)}
      />,
    )

    expect(await screen.findByText("LOADER")).toBeInTheDocument()
  })
})

describe("App email confirmation landing", () => {
  afterEach(() => {
    delete window.umami
  })

  it("reports the landing of a confirmed signup", { timeout: 15000 }, async () => {
    const umamiTrack = vi.fn()
    window.umami = { track: umamiTrack }
    vi.resetModules()
    const { default: App } = await import("./root")
    const { MemoryRouter } = await import("react-router")

    render(
      <App
        {...({
          loaderData: { siteSettings: null },
        } as Route.ComponentProps)}
      />,
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={["/?email-confirmado=1"]}>
            {children}
          </MemoryRouter>
        ),
      },
    )

    await waitFor(() =>
      expect(umamiTrack).toHaveBeenCalledWith("email_confirmed", undefined),
    )
  })
})

describe("App chrome on admin pages", () => {
  async function renderAt(path: string) {
    vi.resetModules()
    const { MemoryRouter } = await import("react-router")
    const { default: App } = await import("./root")
    render(
      <MemoryRouter initialEntries={[path]}>
        <App
          {...({
            loaderData: { draftMode: false, siteSettings: null },
          } as Route.ComponentProps)}
        />
      </MemoryRouter>,
    )
  }

  it("leaves the site header out of the admin, which has its own menu", { timeout: 15000 }, async () => {
    await renderAt("/admin/eventos")

    expect(screen.queryByTestId("chrome")).not.toBeInTheDocument()
  })

  it("keeps the site header on a page whose path only starts like admin", { timeout: 15000 }, async () => {
    await renderAt("/administracao")

    expect(screen.getByTestId("chrome")).toBeInTheDocument()
  })
})

describe("App chrome with the new design", () => {
  async function renderWith(
    newDesign?: boolean,
    loaderData: Record<string, unknown> = {},
  ) {
    vi.resetModules()
    const { MemoryRouter } = await import("react-router")
    const { default: App } = await import("./root")
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App
          {...({
            loaderData: {
              draftMode: false,
              siteSettings: null,
              newDesign,
              ...loaderData,
            },
          } as Route.ComponentProps)}
        />
      </MemoryRouter>,
    )
  }

  it("tells the header the new design is on, for the light and dark switch", { timeout: 15000 }, async () => {
    await renderWith(true)

    expect(screen.getByTestId("chrome")).toHaveAttribute("data-new-design", "true")
  })

  it("keeps today's header without the key", { timeout: 15000 }, async () => {
    await renderWith(undefined)

    expect(screen.getByTestId("chrome")).toHaveAttribute("data-new-design", "false")
  })

  it("hands the header the main links and the theme the person chose", { timeout: 15000 }, async () => {
    await renderWith(true, {
      siteSettings: { navigation: [], mainNavigation: [{ label: "MAIN" }] },
      theme: "dark",
    })

    expect(screen.getByTestId("chrome")).toHaveAttribute("data-main", "MAIN")
    expect(screen.getByTestId("chrome")).toHaveAttribute(
      "data-theme-choice",
      "dark",
    )
  })
})

describe("App age gate", () => {
  async function renderWith(loaderData: Record<string, unknown>) {
    vi.resetModules()
    const { MemoryRouter } = await import("react-router")
    const { default: App } = await import("./root")
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App
          {...({
            loaderData: { draftMode: false, siteSettings: null, ...loaderData },
          } as Route.ComponentProps)}
        />
      </MemoryRouter>,
    )
  }

  it("hands the age question the visitor's answer and its texts", { timeout: 15000 }, async () => {
    const ageGateCopy = { copy: {}, live: null }

    await renderWith({ currentUser: null, ageConfirmed: false, ageGateCopy })

    expect(ageGateProps.last).toEqual({
      signedIn: false,
      confirmed: false,
      copy: ageGateCopy,
    })
  })

  it("tells the age question someone is signed in", { timeout: 15000 }, async () => {
    await renderWith({ currentUser: { id: "user-1" }, ageConfirmed: true })

    expect(ageGateProps.last).toEqual({
      signedIn: true,
      confirmed: true,
      copy: null,
    })
  })
})

describe("App new design context", () => {
  async function renderAt(path: string) {
    vi.resetModules()
    const { default: App } = await import("./root")
    const { useNewDesignContext } = await import(
      "~/lib/hooks/new-design-context"
    )
    const { createMemoryRouter, RouterProvider } = await import("react-router")
    function Probe() {
      return <p data-testid="probe">{String(useNewDesignContext())}</p>
    }
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <App
              {...({
                loaderData: { siteSettings: null, newDesign: true },
              } as Route.ComponentProps)}
            />
          ),
          children: [{ path: "*", element: <Probe /> }],
        },
      ],
      { initialEntries: [path] },
    )
    render(<RouterProvider router={router} />)
    return (await screen.findByTestId("probe")).textContent
  }

  it("hands the new design to the forms of the site with the key on", { timeout: 15000 }, async () => {
    expect(await renderAt("/eventos")).toBe("true")
  })

  it("keeps the admin's forms as they are today, key or not", { timeout: 15000 }, async () => {
    expect(await renderAt("/admin/eventos")).toBe("false")
  })
})
