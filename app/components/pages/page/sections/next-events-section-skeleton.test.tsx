import { describe, expect, it } from "vitest"
import { renderWithRouter, screen } from "~/test/test-utils"
import { NextEventsSectionSkeleton } from "./next-events-section-skeleton"

const content = {
  title: "Agenda do editor",
  subtitle: "Subtítulo do editor.",
  count: 3,
}

describe("NextEventsSectionSkeleton", () => {
  it("renders the Editor's section title and subtitle while events load", () => {
    renderWithRouter(<NextEventsSectionSkeleton content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Agenda do editor" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Subtítulo do editor.")).toBeInTheDocument()
    expect(screen.getByTestId("homepage-next-events-skeleton")).toHaveAttribute(
      "aria-busy",
      "true",
    )
  })

  it("lays the placeholders out like the cards they stand for", () => {
    renderWithRouter(<NextEventsSectionSkeleton content={content} />)

    const row = screen.getByTestId("homepage-next-events-skeleton")

    expect(row).toHaveClass("md:flex-row", "md:flex-wrap", "md:w-full")
    expect(row).toHaveClass("md:max-w-[88rem]")
    for (const placeholder of row.children) {
      expect(placeholder).toHaveClass(
        "md:flex-none",
        "md:w-[calc((100%-2rem)/3)]",
      )
    }
  })
})
