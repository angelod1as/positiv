import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { headerCopy, newsDialogCopy } from "~/copy/layout"
import paths from "~/lib/paths"
import { render, screen, within } from "~/test/test-utils"
import { NewDesignBar } from "./new-design-bar"

const { mockTrack } = vi.hoisted(() => ({ mockTrack: vi.fn() }))

vi.mock("~/lib/hooks/use-analytics", () => ({
  useAnalytics: () => ({ track: mockTrack }),
}))

vi.mock("../news-dialog/news-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../news-dialog/news-utils")>()),
  hasVisibleNews: () => true,
}))

const mainNavigation = [
  { _key: "sobre", label: "Sobre a Positiv", href: "/sobre" },
  { _key: "regras", label: "Regras e acordos", href: "/regras" },
]

const navigation = [
  { _key: "saude", label: "Saúde e prevenção", href: "/saude" },
  { _key: "instagram", label: "Instagram", href: "https://instagram.com/x" },
]

const profile = (permissions: string[] = []) => ({
  id: "profile-1",
  email: "marina@example.com",
  full_name: "Marina Silva",
  social_name: "Marina",
  basic_data_filled: true,
  created_at: "2024-01-01T00:00:00Z",
  permissions,
})

type Props = ComponentProps<typeof NewDesignBar>

function renderBar(props: Partial<Props> = {}, path = "/") {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <NewDesignBar
            profile={null}
            isThereAnyNews={false}
            mainNavigation={mainNavigation}
            navigation={navigation}
            theme={null}
            {...props}
          />
        ),
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const bar = () =>
  screen.getByRole("navigation", { name: headerCopy.navigationLabel })
const openMenu = () =>
  userEvent.click(screen.getByRole("button", { name: headerCopy.openMenu }))
const openMyArea = () =>
  userEvent.click(screen.getByRole("button", { name: /Minha área/ }))
const panel = () => screen.getByRole("region", { name: headerCopy.menuTitle })

beforeEach(() => mockTrack.mockClear())

// Choosing a theme in a test writes it to the page and the cookie.
afterEach(() => {
  document.documentElement.removeAttribute("data-theme")
  document.cookie = "theme=; Path=/; Max-Age=0"
})

describe("NewDesignBar — a visitor", () => {
  it("shows the main links in the bar, in order", () => {
    renderBar()

    expect(
      within(bar())
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Sobre a Positiv", "Regras e acordos"])
  })

  it("keeps the bar to four links, should a document carry more", () => {
    renderBar({
      mainNavigation: ["a", "b", "c", "d", "e"].map((key) => ({
        _key: key,
        label: key,
        href: `/${key}`,
      })),
    })

    expect(
      within(bar())
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["a", "b", "c", "d"])
  })

  it("leaves the bar without links when the Editors chose none", () => {
    renderBar({ mainNavigation: [] })

    expect(
      screen.queryByRole("navigation", { name: headerCopy.navigationLabel }),
    ).not.toBeInTheDocument()
  })

  it("marks the current page in the bar", () => {
    renderBar({}, "/regras")

    expect(
      within(bar()).getByRole("link", { name: "Regras e acordos" }),
    ).toHaveAttribute("aria-current", "page")
    expect(
      within(bar()).getByRole("link", { name: "Sobre a Positiv" }),
    ).not.toHaveAttribute("aria-current")
  })

  it("offers to log in, and records the click", async () => {
    renderBar()

    const login = screen.getByRole("link", { name: headerCopy.login })
    expect(login).toHaveAttribute("href", paths.auth.LOGIN)

    await userEvent.click(login)
    expect(mockTrack).toHaveBeenCalledWith("auth_link_clicked", {
      action: "login",
      area: "header",
    })
  })

  it("hides the login button on the login page", () => {
    renderBar({}, paths.auth.LOGIN)

    expect(
      screen.queryByRole("link", { name: headerCopy.login }),
    ).not.toBeInTheDocument()
  })

  it("has no Minha área", () => {
    renderBar()

    expect(
      screen.queryByRole("button", { name: /Minha área/ }),
    ).not.toBeInTheDocument()
  })

  it("keeps the menu closed until asked", () => {
    renderBar()

    expect(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    ).toHaveAttribute("aria-expanded", "false")
    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
  })

  it("opens the menu with the main links, the menu links and the theme", async () => {
    renderBar()

    await openMenu()

    const menu = within(panel())
    expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Sobre a Positiv",
      "Regras e acordos",
      "Saúde e prevenção",
      "Instagram",
    ])
    expect(
      menu.getByRole("group", { name: headerCopy.theme }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: headerCopy.closeMenu }),
    ).toHaveAttribute("aria-expanded", "true")
  })

  it("keeps the menu for the theme even without any links", async () => {
    renderBar({ mainNavigation: [], navigation: [] })

    await openMenu()

    expect(
      within(panel()).getByRole("group", { name: headerCopy.theme }),
    ).toBeInTheDocument()
  })

  it("marks the theme the person chose", async () => {
    renderBar({ theme: "dark" })

    await openMenu()

    expect(
      within(panel()).getByRole("button", { name: headerCopy.themeDark }),
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("still marks the theme just chosen after closing and reopening", async () => {
    renderBar({ theme: null })

    await openMenu()
    await userEvent.click(
      within(panel()).getByRole("button", { name: headerCopy.themeDark }),
    )
    await userEvent.keyboard("{Escape}")
    await openMenu()

    expect(
      within(panel()).getByRole("button", { name: headerCopy.themeDark }),
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("follows the theme the loader reads again, set elsewhere", async () => {
    const element = (theme: "light" | "dark" | null) => (
      <NewDesignBar
        profile={null}
        isThereAnyNews={false}
        mainNavigation={[]}
        navigation={[]}
        theme={theme}
      />
    )
    const router = createMemoryRouter([{ path: "*", element: element(null) }])
    const { rerender } = render(<RouterProvider router={router} />)
    const next = createMemoryRouter([{ path: "*", element: element("dark") }])
    rerender(<RouterProvider router={next} />)

    await openMenu()

    expect(
      within(panel()).getByRole("button", { name: headerCopy.themeDark }),
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("opens a link to another site in a new tab", async () => {
    renderBar()

    await openMenu()

    expect(
      within(panel()).getByRole("link", { name: "Instagram" }),
    ).toHaveAttribute("target", "_blank")
  })

  it("records a click on a link and closes the menu", async () => {
    renderBar()

    await openMenu()
    await userEvent.click(
      within(panel()).getByRole("link", { name: "Saúde e prevenção" }),
    )

    expect(mockTrack).toHaveBeenCalledWith("nav_link_clicked", {
      area: "header",
      label: "Saúde e prevenção",
      href: "/saude",
    })
    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
  })

  it("closes on Escape and hands focus back to its button", async () => {
    renderBar()

    await openMenu()
    await userEvent.keyboard("{Escape}")

    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: headerCopy.openMenu }),
    ).toHaveFocus()
  })

  it("leaves an Escape another handler already took", async () => {
    renderBar()
    await openMenu()
    const takeEscape = (event: KeyboardEvent) => event.preventDefault()
    document.addEventListener("keydown", takeEscape, { capture: true })

    await userEvent.keyboard("{Escape}")

    document.removeEventListener("keydown", takeEscape, { capture: true })
    expect(panel()).toBeInTheDocument()
  })

  it("holds the page still behind the menu on a phone, and lets it go", async () => {
    renderBar()

    await openMenu()
    expect(document.body).toHaveClass("max-sm:overflow-hidden")

    await userEvent.keyboard("{Escape}")
    expect(document.body).not.toHaveClass("max-sm:overflow-hidden")
  })

  it("closes once the keyboard takes focus past it, to the page behind", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "*",
          element: (
            <>
              <NewDesignBar
                profile={null}
                isThereAnyNews={false}
                mainNavigation={[]}
                navigation={[]}
                theme={null}
              />
              <button type="button">Behind</button>
            </>
          ),
        },
      ],
      { initialEntries: ["/"] },
    )
    render(<RouterProvider router={router} />)

    await openMenu()
    // From the menu button through Claro, Escuro and Sistema, then out.
    for (let step = 0; step < 4; step++) await userEvent.tab()

    expect(screen.getByRole("button", { name: "Behind" })).toHaveFocus()

    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
  })

  it("closes on a click outside it", async () => {
    renderBar()

    await openMenu()
    await userEvent.click(document.body)

    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
  })

  it("stays open while the person uses it", async () => {
    renderBar()

    await openMenu()
    await userEvent.click(
      within(panel()).getByRole("button", { name: headerCopy.themeLight }),
    )

    expect(panel()).toBeInTheDocument()
  })
})

describe("NewDesignBar — signed in", () => {
  it("shows Minha área instead of the login and the menu buttons", () => {
    renderBar({ profile: profile() })

    expect(
      screen.getByRole("button", { name: headerCopy.myArea }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: headerCopy.login }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: headerCopy.openMenu }),
    ).not.toBeInTheDocument()
  })

  it("keeps the main links in the bar", () => {
    renderBar({ profile: profile() })

    expect(within(bar()).getAllByRole("link")).toHaveLength(2)
  })

  it("puts everything in Minha área, in order", async () => {
    renderBar({ profile: profile() })

    await openMyArea()

    const menu = within(panel())
    expect(menu.getByText(headerCopy.greeting("Marina"))).toBeInTheDocument()
    expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Sobre a Positiv",
      "Regras e acordos",
      headerCopy.myEvents,
      headerCopy.myAccount,
      "Saúde e prevenção",
      "Instagram",
    ])
    expect(menu.getByText(headerCopy.moreLinks)).toBeInTheDocument()
    expect(
      menu.getByRole("group", { name: headerCopy.theme }),
    ).toBeInTheDocument()
    expect(
      menu.getByRole("button", { name: headerCopy.logout }),
    ).toBeInTheDocument()
  })

  it("links to the dashboard and the account", async () => {
    renderBar({ profile: profile() })

    await openMyArea()

    const menu = within(panel())
    expect(
      menu.getByRole("link", { name: headerCopy.myEvents }),
    ).toHaveAttribute("href", paths.dash.DASHBOARD)
    expect(
      menu.getByRole("link", { name: headerCopy.myAccount }),
    ).toHaveAttribute("href", paths.dash.account.ACCOUNT)
  })

  it("leaves out Mais da Positiv without menu links", async () => {
    renderBar({ profile: profile(), navigation: [] })

    await openMyArea()

    expect(
      within(panel()).queryByText(headerCopy.moreLinks),
    ).not.toBeInTheDocument()
  })

  it("keeps the greeting out of session recordings", async () => {
    renderBar({ profile: profile() })

    await openMyArea()

    expect(
      within(panel()).getByText(headerCopy.greeting("Marina")),
    ).toHaveAttribute("data-umami-block")
  })

  it("greets a visitor known only by email", async () => {
    renderBar({ userEmail: "someone@example.com" })

    await openMyArea()

    expect(
      within(panel()).getByText(headerCopy.greeting("someone@example.com")),
    ).toBeInTheDocument()
  })

  it("logs out through the account page", async () => {
    renderBar({ profile: profile() })

    await openMyArea()

    const logout = within(panel()).getByRole("button", {
      name: headerCopy.logout,
    })
    expect(logout).toHaveAttribute("type", "submit")
    expect(logout.closest("form")).toHaveAttribute(
      "action",
      paths.dash.account.ACCOUNT,
    )
    expect(logout.closest("form")).toHaveAttribute("method", "post")
  })

  it("shows the admin area to whoever may enter the admin panel", async () => {
    renderBar({ profile: profile(["admin.panel"]) })

    await openMyArea()

    expect(
      within(panel()).getByRole("link", { name: headerCopy.adminTitle }),
    ).toHaveAttribute("href", paths.admin.ADMIN_DASHBOARD)
  })

  it("hides it from a staff", async () => {
    renderBar({ profile: profile(["events.apply_direct"]) })

    await openMyArea()

    expect(
      within(panel()).queryByRole("link", { name: headerCopy.adminTitle }),
    ).not.toBeInTheDocument()
  })

  it("says on the button when there is news, and opens it from the menu", async () => {
    renderBar({ profile: profile(), isThereAnyNews: true })

    await userEvent.click(
      screen.getByRole("button", { name: headerCopy.myAreaWithNews }),
    )
    await userEvent.click(
      within(panel()).getByRole("button", { name: headerCopy.news }),
    )

    expect(
      await screen.findByRole("alertdialog", { name: newsDialogCopy.title }),
    ).toBeInTheDocument()
    // The dialog hides the page from screen readers, the menu included.
    expect(
      screen.getByRole("region", { name: headerCopy.menuTitle, hidden: true }),
    ).toBeInTheDocument()
  })

  it("has no news item without news", async () => {
    renderBar({ profile: profile() })

    await openMyArea()

    expect(
      within(panel()).queryByRole("button", { name: headerCopy.news }),
    ).not.toBeInTheDocument()
  })

  it("closes once the person goes to another page", async () => {
    const router = renderBar({ profile: profile() })

    await openMyArea()
    await userEvent.click(
      within(panel()).getByRole("link", { name: headerCopy.myAccount }),
    )

    expect(router.state.location.pathname).toBe(paths.dash.account.ACCOUNT)
    expect(
      screen.queryByRole("region", { name: headerCopy.menuTitle }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: headerCopy.myArea }),
    ).toHaveAttribute("aria-expanded", "false")
  })
})
