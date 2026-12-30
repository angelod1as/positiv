import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { siteSettingsSchema } from "~/business/cms/site-settings.schema"
import { footerCopy, headerCopy, newsDialogCopy } from "~/copy/layout"
import { siteSettingsDocument } from "~/test/site-settings-documents"
import { renderWithDataRouter, screen, within } from "~/test/test-utils"
import { Footer } from "./footer"

const { mockTrack } = vi.hoisted(() => ({ mockTrack: vi.fn() }))

vi.mock("~/lib/hooks/use-analytics", () => ({
  useAnalytics: () => ({ track: mockTrack }),
}))

const siteSettings = siteSettingsSchema.parse(siteSettingsDocument())

function renderFooter(settings: typeof siteSettings | null) {
  return renderWithDataRouter(
    <Footer newDesign isThereAnyNews={false} siteSettings={settings} />,
  )
}

describe("Footer under the new design", () => {
  beforeEach(() => {
    mockTrack.mockClear()
  })

  it("leads with the logo, a link home", () => {
    renderFooter(siteSettings)

    const footer = screen.getByRole("contentinfo")
    expect(
      within(footer).getByRole("link", { name: headerCopy.logoAlt }),
    ).toHaveAttribute("href", "/")
    expect(screen.queryByTestId("footer-grid")).not.toBeInTheDocument()
  })

  it("renders each link group under its title and records a click", async () => {
    renderFooter(siteSettings)

    const group = screen.getByRole("list", { name: "A Positiv" })
    const link = within(group).getByRole("link", { name: "Início" })
    expect(link).toHaveAttribute("href", "/")

    await userEvent.click(link)
    expect(mockTrack).toHaveBeenCalledWith("nav_link_clicked", {
      area: "footer",
      label: "Início",
      href: "/",
    })
  })

  it("renders the text, the news, Open Source and Instagram", () => {
    renderFooter(siteSettings)

    expect(
      screen.getByText("© 2025 Positiv. Todos os direitos reservados."),
    ).toBeInTheDocument()
    expect(screen.getByText(newsDialogCopy.trigger)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open Source" })).toHaveAttribute(
      "href",
      "https://github.com/angelod1as/positiv",
    )
    expect(
      screen.getByRole("link", { name: new RegExp(footerCopy.instagram) }),
    ).toHaveAttribute("href", "https://instagram.com/positivparty")
  })

  it("records a click on Instagram", async () => {
    renderFooter(siteSettings)

    const instagram = screen.getByRole("link", {
      name: new RegExp(footerCopy.instagram),
    })
    // jsdom cannot follow the link, and says so loudly.
    instagram.addEventListener("click", (event) => event.preventDefault())
    await userEvent.click(instagram)

    expect(mockTrack).toHaveBeenCalledWith("outbound_link_clicked", {
      destination: "instagram",
      area: "footer",
    })
  })

  it("without Site Settings, keeps the code's copyright and Instagram", () => {
    renderFooter(null)

    expect(screen.getByText(footerCopy.copyright)).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: new RegExp(footerCopy.instagram) }),
    ).toHaveAttribute("href", "https://instagram.com/positivparty")
    expect(
      screen.queryByRole("list", { name: "A Positiv" }),
    ).not.toBeInTheDocument()
  })

  it("names each link group on its own when two footers share a page", () => {
    renderWithDataRouter(
      <>
        <Footer newDesign isThereAnyNews={false} siteSettings={siteSettings} />
        <Footer newDesign isThereAnyNews={false} siteSettings={siteSettings} />
      </>,
    )

    const ids = screen
      .getAllByText("A Positiv")
      .map((title) => title.getAttribute("id"))
    expect(new Set(ids).size).toBe(2)
    expect(screen.getAllByRole("list", { name: "A Positiv" })).toHaveLength(2)
  })

  it("opens Instagram in a new tab without handing it this page", () => {
    renderFooter(siteSettings)

    expect(
      screen.getByRole("link", { name: new RegExp(footerCopy.instagram) }),
    ).toHaveAttribute("rel", "noopener noreferrer")
  })
})

