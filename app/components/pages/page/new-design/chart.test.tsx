import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { pageSectionDocumentSchema } from "~/business/cms/page.schema"
import { homepageCopy } from "~/copy/homepage"
import { sections } from "~/test/page-documents"
import { render, screen } from "~/test/test-utils"
import { Chart } from "./chart"

const content = (() => {
  const parsed = pageSectionDocumentSchema.parse({
    ...sections.chartSection,
    chartType: "proportion",
  })
  if (parsed._type !== "chartSection") throw new Error("Not a chart")
  return parsed
})()

describe("Chart", () => {
  it("renders the summary under the title, in the support colour", () => {
    render(<Chart content={content} />)

    const title = screen.getByRole("heading", {
      level: 2,
      name: "Festas por ano",
    })
    const summary = screen.getByText(content.summary).closest("p")
    expect(summary).toHaveClass("text-soft")
    expect(title.parentElement).toContainElement(summary)
  })

  it("opens the same data as a table from an outlined button", async () => {
    const user = userEvent.setup()
    render(<Chart content={content} />)

    const toggle = screen.getByRole("button", {
      name: homepageCopy.chart.viewData,
    })
    expect(toggle).toHaveClass("rounded-full", "border-ink")
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    await user.click(toggle)

    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("table")).toBeInTheDocument()
    expect(
      screen.getByRole("rowheader", { name: "2025" }),
    ).toBeInTheDocument()
  })
})
