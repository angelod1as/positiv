import type { PageContent } from "~/business/cms/content.schema"
import { describe, expect, it } from "vitest"
import { renderWithRouter, screen, within } from "~/test/test-utils"
import { paragraph } from "~/test/page-documents"
import { About } from "./about"

type Body = PageContent["about"]["cards"][number]["body"]

const content: PageContent["about"] = {
  title: "Mas como é?",
  cards: [
    { _key: "a", title: "suruba não é bagunça", body: paragraph("Regras.") as Body },
    { _key: "b", title: "comunidade", body: paragraph("Consentimento.") as Body },
    { _key: "c", title: "para quem?", body: paragraph("Maiores de 18.") as Body },
  ],
}

describe("About", () => {
  it("renders the Editor's title over the three points, each under its heading", () => {
    renderWithRouter(<About content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Mas como é?" }),
    ).toBeInTheDocument()
    const points = screen.getAllByRole("listitem")
    expect(points).toHaveLength(3)
    expect(
      within(points[1]).getByRole("heading", { level: 3, name: "comunidade" }),
    ).toBeInTheDocument()
    expect(within(points[1]).getByText("Consentimento.")).toBeInTheDocument()
  })

  it("draws no icon beside the points", () => {
    const { container } = renderWithRouter(<About content={content} />)

    expect(container.querySelector("svg")).toBeNull()
  })
})
