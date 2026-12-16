import { describe, expect, it } from "vitest"
import { renderWithRouter as render, screen, within } from "~/test/test-utils"
import { OpenSurveys } from "./open-surveys"

const festa = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const outra = "4a3c9d2f-0b5e-4f8c-9d3b-2e6f7a8b9c0d"

describe("OpenSurveys", () => {
  it("points the person to each survey they may answer", () => {
    render(
      <OpenSurveys
        surveys={[
          { eventId: festa, title: "Festa de dezembro" },
          { eventId: outra, title: "Festa de novembro" },
        ]}
      />,
    )

    const items = within(
      screen.getByRole("list", { name: "Pesquisas abertas" }),
    ).getAllByRole("listitem")

    expect(items).toHaveLength(2)
    const [first, second] = items as [HTMLElement, HTMLElement]
    expect(first).toHaveTextContent("Festa de dezembro")
    expect(
      within(first).getByRole("link", { name: "Responder pesquisa" }),
    ).toHaveAttribute("href", `/pesquisa/${festa}`)
    expect(
      within(second).getByRole("link", { name: "Responder pesquisa" }),
    ).toHaveAttribute("href", `/pesquisa/${outra}`)
  })

  it("shows nothing when there is no survey to answer", () => {
    const { container } = render(<OpenSurveys surveys={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
