import { describe, expect, it } from "vitest"
import { renderWithRouter as render, screen, within } from "~/test/test-utils"
import { MemberStrip } from "./member-strip"

describe("MemberStrip", () => {
  it("shows the person's three numbers and a way to see more", () => {
    render(
      <MemberStrip
        summary={{
          attended: 7,
          since: "2024-03-15T22:00:00.000Z",
          surveysAnswered: 4,
        }}
      />,
    )

    const strip = screen.getByRole("region", { name: "Você na Positiv" })
    expect(within(strip).getByText("7")).toBeInTheDocument()
    expect(within(strip).getByText("Festas em que foi")).toBeInTheDocument()
    expect(within(strip).getByText("mar. 2024")).toBeInTheDocument()
    expect(within(strip).getByText("Na Positiv desde")).toBeInTheDocument()
    expect(within(strip).getByText("4")).toBeInTheDocument()
    expect(within(strip).getByText("Feedbacks respondidos")).toBeInTheDocument()
    expect(within(strip).getByRole("link", { name: "Ver mais" })).toHaveAttribute(
      "href",
      "/dashboard/minhas-festas",
    )
  })

  it("stacks the numbers on a phone and lines them up from desktop width", () => {
    render(
      <MemberStrip
        summary={{
          attended: 7,
          since: "2024-03-15T22:00:00.000Z",
          surveysAnswered: 4,
        }}
      />,
    )

    const list = screen.getByText("Festas em que foi").closest("dl")
    expect(list).toHaveClass("flex-col", "lg:grid", "lg:grid-cols-[1fr_1.3fr_1fr]")
    expect(list).not.toHaveClass("grid")
  })

  it("stacks the two numbers the same way when the date is missing", () => {
    render(
      <MemberStrip summary={{ attended: 1, since: null, surveysAnswered: 0 }} />,
    )

    const list = screen.getByText("Festas em que foi").closest("dl")
    expect(list).toHaveClass("flex-col", "lg:grid-cols-2")
  })

  it("leaves the first party's date out when none has one", () => {
    render(
      <MemberStrip summary={{ attended: 1, since: null, surveysAnswered: 0 }} />,
    )

    expect(screen.queryByText("Na Positiv desde")).not.toBeInTheDocument()
  })

  it("shows nothing for someone who never went to a party", () => {
    const { container } = render(<MemberStrip summary={null} />)

    expect(container).toBeEmptyDOMElement()
  })
})
