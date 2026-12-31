import { describe, expect, it } from "vitest"
import { portableTextSchema } from "~/business/cms/content.schema"
import { homepageCopy } from "~/copy/homepage"
import paths from "~/lib/paths"
import { paragraph } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { Banner } from "./banner"

const content = {
  title: "Não perca nossos próximos eventos",
  body: portableTextSchema.parse(paragraph("Faça login para se inscrever.")),
}

describe("Banner", () => {
  it("asks a visitor to sign in, in one filled button", () => {
    renderWithRouter(<Banner content={content} isLoggedIn={false} />)

    expect(
      screen.getByRole("heading", { level: 2, name: content.title }),
    ).toBeInTheDocument()
    expect(screen.getByText("Faça login para se inscrever.")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: homepageCopy.ctaBanner.loggedOutCta }),
    ).toHaveAttribute("href", paths.auth.LOGIN)
    expect(screen.getAllByRole("link")).toHaveLength(1)
  })

  it("sends someone signed in to their area", () => {
    renderWithRouter(<Banner content={content} isLoggedIn />)

    expect(
      screen.getByRole("link", { name: homepageCopy.ctaBanner.loggedInCta }),
    ).toHaveAttribute("href", paths.dash.DASHBOARD)
  })

  it("sits on an outlined card, never the whole texture", () => {
    const { container } = renderWithRouter(
      <Banner content={content} isLoggedIn={false} />,
    )

    expect(container.querySelector(".bg-image, .bg-malha")).toBeNull()
    expect(container.querySelector(".border-ink")).not.toBeNull()
  })
})
