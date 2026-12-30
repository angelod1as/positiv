import { describe, expect, it } from "vitest"
import { pageSectionDocumentSchema } from "~/business/cms/page.schema"
import { sections } from "~/test/page-documents"
import { rulesFixture } from "~/test/rules-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { Rules } from "./rules"

const content = (() => {
  const parsed = pageSectionDocumentSchema.parse({
    ...sections.rulesSection,
    title: "Regras gerais",
    subtitle: "Para todo mundo",
  })
  if (parsed._type !== "rulesSection") throw new Error("Not rules")
  return parsed
})()

describe("Rules", () => {
  it("renders the title, the subtitle and each rule as a note under it", () => {
    renderWithRouter(<Rules content={content} privateRules={null} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Regras gerais" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Para todo mundo")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 3, name: "Apenas SIM é SIM" }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("note")).toHaveLength(1)
  })

  it("renders the private rules the loader read", () => {
    renderWithRouter(
      <Rules
        content={{ ...content, part: "privateRules", rules: null }}
        privateRules={rulesFixture.privateRules}
      />,
    )

    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "🥡 A Positiv não é marmitaria 🥡",
      }),
    ).toBeInTheDocument()
  })

  it("renders nothing when there is no rule to show", () => {
    const { container } = renderWithRouter(
      <Rules
        content={{ ...content, part: "privateRules", rules: null }}
        privateRules={null}
      />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
