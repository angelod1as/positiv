import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { adminMenuCopy } from "~/copy/admin"
import paths from "~/lib/paths"
import { render, screen, within } from "~/test/test-utils"
import { AdminShell } from "./admin-shell"
import type { Crumb } from "./admin-trail"

const { sections, external } = adminMenuCopy
const {
  root: { HOME },
  admin: {
    ADMIN_DASHBOARD,
    ADMIN_PARTICIPANTS,
    ADMIN_FEEDBACKS,
    ADMIN_DATAVIZ,
    ADMIN_SETTINGS,
    events: { ADMIN_EVENTS },
  },
} = paths

function renderShell({
  path = ADMIN_DASHBOARD,
  asaasUrl = "https://www.asaas.com",
  trail = [{ label: sections.dashboard }],
}: { path?: string; asaasUrl?: string | null; trail?: Crumb[] } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminShell
        studioUrl="https://studio.example.com"
        asaasUrl={asaasUrl}
        trail={trail}
      >
        <p>conteúdo</p>
      </AdminShell>
    </MemoryRouter>,
  )
}

const sidebar = () =>
  screen.getByRole("navigation", { name: adminMenuCopy.menu })

describe("AdminShell", () => {
  it("lists every admin section in the menu, in order", () => {
    renderShell()

    const links = within(sidebar()).getAllByRole("link")
    expect(links.slice(0, 6).map((link) => link.getAttribute("href"))).toEqual(
      [
        ADMIN_DASHBOARD,
        ADMIN_EVENTS,
        ADMIN_PARTICIPANTS,
        ADMIN_FEEDBACKS,
        ADMIN_DATAVIZ,
        ADMIN_SETTINGS,
      ],
    )
    expect(links.slice(0, 6).map((link) => link.textContent)).toEqual([
      sections.dashboard,
      sections.events,
      sections.profiles,
      sections.feedbacks,
      sections.dataviz,
      sections.settings,
    ])
  })

  it("marks the section of the page the admin is on", () => {
    renderShell({ path: `${ADMIN_EVENTS}/some-event` })

    expect(
      within(sidebar()).getByRole("link", { name: sections.events }),
    ).toHaveAttribute("aria-current", "page")
    expect(
      within(sidebar()).getByRole("link", { name: sections.dashboard }),
    ).not.toHaveAttribute("aria-current")
  })

  it("opens the Studio and Asaas in a new tab and leads back to the site", () => {
    renderShell()

    expect(
      within(sidebar()).getByRole("link", { name: external.studio }),
    ).toHaveAttribute("href", "https://studio.example.com")
    expect(
      within(sidebar()).getByRole("link", { name: external.asaas }),
    ).toHaveAttribute("target", "_blank")
    expect(
      within(sidebar()).getByRole("link", { name: external.site }),
    ).toHaveAttribute("href", HOME)
  })

  it("shows the Positiv logo, which leads back to the site", () => {
    renderShell()

    const logos = screen.getAllByRole("img", { name: adminMenuCopy.logoAlt })
    expect(logos.length).toBeGreaterThan(0)
    for (const logo of logos) {
      expect(logo.closest("a")).toHaveAttribute("href", HOME)
    }
  })

  it("leaves out an \"Admin\" label, which the menu already makes plain", () => {
    renderShell()

    expect(
      screen.queryByRole("link", { name: adminMenuCopy.title }),
    ).not.toBeInTheDocument()
  })

  it("leaves Asaas out for whoever may not manage payments", () => {
    renderShell({ asaasUrl: null })

    expect(
      within(sidebar()).queryByRole("link", { name: external.asaas }),
    ).not.toBeInTheDocument()
  })

  it("shows the path, with a link on every step but the page itself", () => {
    renderShell({
      trail: [
        { label: sections.events, to: ADMIN_EVENTS },
        { label: "Festa" },
      ],
    })

    const breadcrumb = screen.getByRole("navigation", {
      name: adminMenuCopy.breadcrumb,
    })
    expect(
      within(breadcrumb).getByRole("link", { name: sections.events }),
    ).toHaveAttribute("href", ADMIN_EVENTS)
    expect(within(breadcrumb).getByText("Festa")).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(within(breadcrumb).getAllByRole("listitem")).toHaveLength(2)
  })

  it("leaves the path out on a section page, where the menu already says it", () => {
    renderShell()

    expect(
      screen.queryByRole("navigation", { name: adminMenuCopy.breadcrumb }),
    ).not.toBeInTheDocument()
  })

  it("opens the same menu in a drawer on the phone", async () => {
    renderShell()

    await userEvent.click(
      screen.getByRole("button", { name: adminMenuCopy.openMenu }),
    )

    const drawer = await screen.findByRole("dialog")
    expect(
      within(drawer).getByRole("link", { name: sections.feedbacks }),
    ).toHaveAttribute("href", ADMIN_FEEDBACKS)
  })

  it("closes the drawer once the admin picks a section", async () => {
    renderShell()

    await userEvent.click(
      screen.getByRole("button", { name: adminMenuCopy.openMenu }),
    )
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("link", {
        name: sections.feedbacks,
      }),
    )

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
