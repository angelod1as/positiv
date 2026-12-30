import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { portableTextSchema } from "~/business/cms/content.schema"
import { headerCopy, newsDialogCopy, noticeCopy } from "~/copy/layout"
import { paragraph } from "~/test/page-documents"
import { render, renderWithDataRouter, renderWithRouter, screen, within } from "~/test/test-utils"
import { Header } from "./header"

const { mockTrack } = vi.hoisted(() => ({ mockTrack: vi.fn() }))

vi.mock("~/lib/hooks/use-analytics", () => ({
  useAnalytics: () => ({ track: mockTrack }),
}))

vi.mock("../news-dialog/news-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../news-dialog/news-utils")>()),
  hasVisibleNews: () => true,
}))

const navigation = [
  { _key: "sobre", label: "Sobre", href: "/sobre" },
  { _key: "instagram", label: "Instagram", href: "https://instagram.com/x" },
]

function renderHeader(links = navigation) {
  return renderWithRouter(
    <Header profile={null} isThereAnyNews={false} navigation={links} />,
  )
}

describe("Header — the admin link", () => {
  const profile = (permissions: string[]) => ({
    id: "profile-1",
    email: "someone@example.com",
    full_name: "Someone",
    basic_data_filled: true,
    created_at: "2024-01-01T00:00:00Z",
    permissions,
  })

  const renderFor = (permissions: string[]) =>
    renderWithDataRouter(
      <Header profile={profile(permissions)} isThereAnyNews={false} />,
    )

  it("shows the admin area to whoever may enter the admin panel", () => {
    renderFor(["admin.panel", "events.apply_direct"])

    expect(screen.getByTitle(headerCopy.adminTitle)).toBeInTheDocument()
  })

  it("hides it from a staff", () => {
    renderFor(["events.apply_direct"])

    expect(screen.queryByTitle(headerCopy.adminTitle)).not.toBeInTheDocument()
  })
})

describe("Header — the Platform in the menu on small screens", () => {
  const admin = {
    id: "profile-1",
    email: "someone@example.com",
    full_name: "Someone",
    basic_data_filled: true,
    created_at: "2024-01-01T00:00:00Z",
    permissions: ["admin.panel"],
  }

  const renderLoggedIn = ({
    links = navigation,
    isThereAnyNews = false,
  }: { links?: typeof navigation; isThereAnyNews?: boolean } = {}) =>
    renderWithDataRouter(
      <Header
        profile={admin}
        isThereAnyNews={isThereAnyNews}
        navigation={links}
      />,
    )

  const openMenu = () =>
    userEvent.click(screen.getByRole("button", { name: headerCopy.openMenu }))

  it("lists the Platform's links, a divider, then the Navigation", async () => {
    renderLoggedIn()

    await openMenu()

    const menu = screen.getByRole("dialog", { name: headerCopy.menuTitle })
    expect(within(menu).getByText(headerCopy.greeting("Someone"))).toBeInTheDocument()
    const platform = [
      headerCopy.dashboardTitle,
      headerCopy.adminTitle,
      headerCopy.accountTitle,
    ].map((name) => within(menu).getByRole("link", { name }))
    expect(platform[0]).toHaveAttribute("href", "/dashboard")
    const divider = within(menu).getByRole("separator")
    const nav = within(menu).getByRole("navigation", {
      name: headerCopy.navigationLabel,
    })
    const follows = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(platform[0], platform[1])).toBe(true)
    expect(follows(platform[1], platform[2])).toBe(true)
    expect(follows(platform[2], divider)).toBe(true)
    expect(follows(divider, nav)).toBe(true)
  })

  it("puts the menu button last, after the greeting and the buttons", () => {
    renderLoggedIn({ isThereAnyNews: true })

    const inOrder = [
      screen.getByText(headerCopy.greeting("Someone")),
      screen.getByTitle(headerCopy.dashboardTitle),
      screen.getByTitle(headerCopy.adminTitle),
      screen.getByTitle(headerCopy.accountTitle),
      screen.getByRole("button", { name: headerCopy.openMenu }),
    ]

    inOrder.slice(1).forEach((element, index) => {
      expect(
        inOrder[index].compareDocumentPosition(element) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })
  })

  it("cuts a long name short in the bar and wraps it in the menu", async () => {
    renderLoggedIn()
    const inBar = screen.getByText(headerCopy.greeting("Someone"))
    expect(inBar).toHaveClass("truncate")

    await openMenu()

    expect(
      within(screen.getByRole("dialog")).getByText(
        headerCopy.greeting("Someone"),
      ),
    ).toHaveClass("wrap-anywhere")
  })

  // Umami's Block Selector is `[data-umami-block]`: the visitor's name never
  // shows in a replay.
  it("keeps the greeting out of session recordings, in the bar and in the menu", async () => {
    renderLoggedIn()

    await openMenu()

    const greetings = screen.getAllByText(headerCopy.greeting("Someone"))
    expect(greetings).toHaveLength(2)
    for (const greeting of greetings) {
      expect(greeting).toHaveAttribute("data-umami-block")
    }
  })

  it("keeps the menu for the Platform when there is no Navigation", async () => {
    renderLoggedIn({ links: [] })

    await openMenu()

    const menu = screen.getByRole("dialog")
    expect(
      within(menu).getByRole("link", { name: headerCopy.accountTitle }),
    ).toBeInTheDocument()
    expect(within(menu).queryByRole("separator")).not.toBeInTheDocument()
    expect(within(menu).queryByRole("navigation")).not.toBeInTheDocument()
  })

  it("lists the Platform for a visitor known only by email", async () => {
    renderWithDataRouter(
      <Header
        profile={null}
        userEmail="someone@example.com"
        isThereAnyNews={false}
        navigation={navigation}
      />,
    )

    await openMenu()

    const menu = screen.getByRole("dialog")
    expect(
      within(menu).getByText(headerCopy.greeting("someone@example.com")),
    ).toBeInTheDocument()
    expect(
      within(menu).getByRole("link", { name: headerCopy.dashboardTitle }),
    ).toBeInTheDocument()
    expect(
      within(menu).getByRole("link", { name: headerCopy.accountTitle }),
    ).toBeInTheDocument()
    expect(
      within(menu).queryByRole("link", { name: headerCopy.adminTitle }),
    ).not.toBeInTheDocument()
  })

  it("closes the menu once a Platform link in it is followed", async () => {
    renderLoggedIn()

    await openMenu()
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: headerCopy.dashboardTitle,
      }),
    )

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("opens the news from the menu", async () => {
    renderLoggedIn({ isThereAnyNews: true })

    await openMenu()
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: headerCopy.news,
      }),
    )

    expect(
      screen.getByRole("alertdialog", { name: newsDialogCopy.title }),
    ).toBeInTheDocument()
  })
})

describe("Header", () => {
  const openMenu = () =>
    userEvent.click(screen.getByRole("button", { name: headerCopy.openMenu }))

  it("keeps the Navigation behind the menu button at every width", () => {
    renderHeader()

    expect(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Sobre" })).not.toBeInTheDocument()
  })

  it("lists the Navigation links in order in the menu", async () => {
    renderHeader()

    await openMenu()

    const menu = screen.getByRole("dialog", { name: headerCopy.menuTitle })
    const nav = within(menu).getByRole("navigation", {
      name: headerCopy.navigationLabel,
    })
    const links = within(nav).getAllByRole("link")
    expect(links.map((link) => link.textContent)).toEqual([
      "Sobre",
      "Instagram",
    ])
    expect(links[0]).toHaveAttribute("href", "/sobre")
  })

  it("opens a link to another site in a new tab", async () => {
    renderHeader()

    await openMenu()

    expect(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: "Instagram",
      }),
    ).toHaveAttribute("target", "_blank")
  })

  it("keeps the Platform's login button outside the menu, before its button", () => {
    renderHeader()

    const menuButton = screen.getByRole("button", { name: headerCopy.openMenu })
    const login = screen.getByRole("link", { name: headerCopy.login })
    expect(
      login.compareDocumentPosition(menuButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  // At 320px the logo has to give way, or the menu button leaves the screen.
  it("lets the logo shrink on a phone, never the buttons", () => {
    renderHeader()

    const logo = screen.getByRole("img", { name: headerCopy.logoAlt })
    expect(logo).toHaveClass("max-w-full")
    expect(logo.closest("div")).toHaveClass("min-w-0")
    expect(
      screen.getByRole("button", { name: headerCopy.openMenu }).parentElement,
    ).toHaveClass("shrink-0", "sm:shrink")
  })

  it("closes the menu once a link in it is followed", async () => {
    renderHeader()

    await userEvent.click(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    )
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("link", { name: "Sobre" }),
    )

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("closes the menu once a link to another site in it is followed", async () => {
    renderHeader()

    await userEvent.click(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    )
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: "Instagram",
      }),
    )

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("closes the menu on Escape and hands focus back to its button", async () => {
    renderHeader()
    const menuButton = screen.getByRole("button", { name: headerCopy.openMenu })

    await openMenu()
    expect(screen.getByRole("dialog")).toContainElement(
      document.activeElement as HTMLElement,
    )

    await userEvent.keyboard("{Escape}")

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(menuButton).toHaveFocus()
  })

  it("marks the current page in the menu", async () => {
    render(
      <Header profile={null} isThereAnyNews={false} navigation={navigation} />,
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <MemoryRouter initialEntries={["/sobre"]}>{children}</MemoryRouter>
        ),
      },
    )

    await openMenu()

    const menu = screen.getByRole("dialog")
    expect(within(menu).getByRole("link", { name: "Sobre" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(
      within(menu).getByRole("link", { name: "Instagram" }),
    ).not.toHaveAttribute("aria-current")
  })

  it("renders no Navigation and no menu without links", () => {
    renderHeader([])

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: headerCopy.openMenu }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: headerCopy.login }),
    ).toBeInTheDocument()
  })

  describe("the Notice", () => {
    const onPlatformPage = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/dashboard"]}>{children}</MemoryRouter>
    )

    it("shows the Notice on every page", async () => {
      render(
        <Header
          profile={null}
          isThereAnyNews={false}
          notice={portableTextSchema.parse(paragraph("Inscrições abertas!"))}
        />,
        { wrapper: onPlatformPage },
      )

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Inscrições abertas!",
      )
    })

    it("says when the editorial system is unavailable", () => {
      render(
        <Header
          profile={null}
          isThereAnyNews={false}
          editorialSystemUnavailable
        />,
        { wrapper: onPlatformPage },
      )

      expect(screen.getByRole("alert")).toHaveTextContent(
        noticeCopy.editorialSystemUnavailable,
      )
    })
  })

  describe("the space it takes", () => {
    let report: ResizeObserverCallback = () => {}
    const headerHeight = () =>
      document.documentElement.style.getPropertyValue("--site-header-height")

    beforeEach(() => {
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(callback: ResizeObserverCallback) {
            report = callback
          }
          observe() {}
          disconnect() {}
        },
      )
    })

    afterEach(() => {
      vi.unstubAllGlobals()
      document.documentElement.style.removeProperty("--site-header-height")
    })

    it("tells the page how tall it is, so a Notice never covers the content", () => {
      renderHeader()

      report(
        [{ borderBoxSize: [{ blockSize: 120 }] } as never],
        {} as ResizeObserver,
      )

      expect(headerHeight()).toBe("120px")
    })

    it("measures itself in a browser that reports no border box", () => {
      renderHeader()

      report(
        [
          {
            target: { getBoundingClientRect: () => ({ height: 96 }) },
          } as never,
        ],
        {} as ResizeObserver,
      )

      expect(headerHeight()).toBe("96px")
    })

    it("stops claiming space once it is gone", () => {
      const { unmount } = renderHeader()
      report(
        [{ borderBoxSize: [{ blockSize: 120 }] } as never],
        {} as ResizeObserver,
      )

      unmount()

      expect(headerHeight()).toBe("")
    })
  })
})

describe("Header — click tracking", () => {
  beforeEach(() => {
    mockTrack.mockClear()
  })

  it("records a click on a Navigation link", async () => {
    renderHeader()

    await userEvent.click(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    )
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("link", { name: "Sobre" }),
    )

    expect(mockTrack).toHaveBeenCalledWith("nav_link_clicked", {
      area: "header",
      label: "Sobre",
      href: "/sobre",
    })
  })

  it("records a click on the login button", async () => {
    renderHeader([])

    await userEvent.click(screen.getByRole("link", { name: headerCopy.login }))

    expect(mockTrack).toHaveBeenCalledWith("auth_link_clicked", {
      action: "login",
      area: "header",
    })
  })
})

describe("Header — the new design", () => {
  const signedIn = {
    id: "profile-1",
    email: "someone@example.com",
    full_name: "Someone",
    basic_data_filled: true,
    created_at: "2024-01-01T00:00:00Z",
    permissions: [],
  }
  const mainNavigation = [{ _key: "sobre", label: "Sobre", href: "/sobre" }]

  it("draws the new bar, with the main links in sight", () => {
    renderWithDataRouter(
      <Header
        profile={signedIn}
        isThereAnyNews={false}
        navigation={navigation}
        mainNavigation={mainNavigation}
        newDesign
      />,
    )

    expect(
      screen.getByRole("button", { name: headerCopy.myArea }),
    ).toBeInTheDocument()
    expect(
      within(
        screen.getByRole("navigation", { name: headerCopy.navigationLabel }),
      ).getByRole("link", { name: "Sobre" }),
    ).toBeInTheDocument()
    expect(
      screen.queryByTitle(headerCopy.dashboardTitle),
    ).not.toBeInTheDocument()
  })

  it("leaves today's design as it was, main links unused", () => {
    renderWithDataRouter(
      <Header
        profile={signedIn}
        isThereAnyNews={false}
        mainNavigation={mainNavigation}
      />,
    )

    expect(screen.getByTitle(headerCopy.dashboardTitle)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: headerCopy.myArea }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: "Sobre" }),
    ).not.toBeInTheDocument()
  })

  it("keeps the Notice above the new bar", () => {
    renderWithRouter(
      <Header
        profile={null}
        isThereAnyNews={false}
        editorialSystemUnavailable
        newDesign
      />,
    )

    expect(
      screen.getByText(noticeCopy.editorialSystemUnavailable),
    ).toBeInTheDocument()
  })
})
