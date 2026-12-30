import type { PageContent } from "~/business/cms/content.schema"
import { describe, expect, it } from "vitest"
import paths from "~/lib/paths"
import { paragraph } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { CallToAction } from "./call-to-action"

const content: PageContent["feedback"] = {
  title: "Deixe um feedback",
  body: paragraph(
    "Estamos sempre buscando melhorias.",
  ) as PageContent["feedback"]["body"],
  ctaLabel: "Deixar feedback",
}

describe("CallToAction", () => {
  it("renders the Editor's title and text", () => {
    renderWithRouter(<CallToAction content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Deixe um feedback" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Estamos sempre buscando melhorias."),
    ).toBeInTheDocument()
  })

  it("has one action, to the feedback page", () => {
    renderWithRouter(<CallToAction content={content} />)

    const [action, ...others] = screen.getAllByRole("link")
    expect(others).toHaveLength(0)
    expect(action).toHaveAccessibleName("Deixar feedback")
    expect(action).toHaveAttribute("href", paths.root.FEEDBACK)
  })
})
