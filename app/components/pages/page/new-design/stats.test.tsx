import { describe, expect, it } from "vitest"
import { pageSectionDocumentSchema } from "~/business/cms/page.schema"
import { homepageCopy } from "~/copy/homepage"
import { sections } from "~/test/page-documents"
import { render, screen } from "~/test/test-utils"
import { Stats } from "./stats"

const content = (() => {
  const parsed = pageSectionDocumentSchema.parse(sections.statsSection)
  if (parsed._type !== "statsSection") throw new Error("Not stats")
  return parsed
})()

describe("Stats", () => {
  it("renders the title and every card, value then caption", () => {
    render(<Stats content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "O ano em números" }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
    expect(screen.getByText("14")).toBeInTheDocument()
    expect(screen.getByText("festas")).toBeInTheDocument()
  })

  it("keeps the numbers in the text colour, never the brand's", () => {
    render(<Stats content={content} />)

    const value = screen.getByText("14")
    expect(value).toHaveClass("text-ink")
    expect(value.className).not.toMatch(/purple/)
  })

  it("shows a range by its average, between the lowest and the highest", () => {
    render(<Stats content={content} />)

    expect(screen.getByText(homepageCopy.stats.average)).toBeInTheDocument()
    expect(screen.getByText("31,4")).toBeInTheDocument()
    expect(screen.getByText("19")).toBeInTheDocument()
    expect(screen.getByText("64")).toBeInTheDocument()
    expect(screen.getByTestId("range-marker")).toHaveClass("bg-malha")
  })

  it("leads a comparison with the change, the current period's bar in the text colour", () => {
    render(<Stats content={content} />)

    expect(screen.getByText("+9 pontos")).toBeInTheDocument()
    expect(screen.getByText("2025")).toBeInTheDocument()
    expect(screen.getByTestId("period-bar-current")).toHaveClass("bg-ink")
  })

  it("sits on the card colour, with no shadow and no thin grey border", () => {
    render(<Stats content={content} />)

    const card = screen.getAllByRole("listitem")[0]
    expect(card).toHaveClass("bg-card", "rounded-card")
    expect(card.className).not.toMatch(/shadow|(^|\s)border(\s|$)/)
  })
})
