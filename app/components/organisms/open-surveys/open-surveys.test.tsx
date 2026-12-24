import { describe, expect, it } from "vitest"
import { renderWithRouter as render, screen, within } from "~/test/test-utils"
import { OpenSurveys } from "./open-surveys"

const festa = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const outra = "4a3c9d2f-0b5e-4f8c-9d3b-2e6f7a8b9c0d"

const now = new Date("2026-12-11T12:00:00.000Z")
const day = 24 * 60 * 60 * 1000
const closingIn = (ms: number) => new Date(now.getTime() + ms).toISOString()

describe("OpenSurveys", () => {
  it("points the person to each survey they may answer", () => {
    render(
      <OpenSurveys
        now={now}
        surveys={[
          { eventId: festa, title: "Festa de dezembro", closesAt: closingIn(3 * day) },
          { eventId: outra, title: "Festa de novembro", closesAt: closingIn(day) },
        ]}
      />,
    )

    const items = within(
      screen.getByRole("list", { name: "Pesquisas abertas" }),
    ).getAllByRole("listitem")

    expect(items).toHaveLength(2)
    const [first, second] = items as [HTMLElement, HTMLElement]
    expect(
      within(first).getByRole("heading", { name: "Festa de dezembro" }),
    ).toBeInTheDocument()
    expect(
      within(first).getByRole("link", { name: "Responder pesquisa" }),
    ).toHaveAttribute("href", `/pesquisa/${festa}`)
    expect(
      within(second).getByRole("link", { name: "Responder pesquisa" }),
    ).toHaveAttribute("href", `/pesquisa/${outra}`)
  })

  it("says how long the survey stays open", () => {
    render(
      <OpenSurveys
        now={now}
        surveys={[
          { eventId: festa, title: "Três dias", closesAt: closingIn(3 * day + 60_000) },
          { eventId: outra, title: "Um dia", closesAt: closingIn(day + 60_000) },
          {
            eventId: "5b4d0e3a-1c6f-4a9d-8e4c-3f7a8b9c0d1e",
            title: "Último dia",
            closesAt: closingIn(60_000),
          },
        ]}
      />,
    )

    const [three, one, last] = screen.getAllByRole("listitem") as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ]
    expect(three).toHaveTextContent("Fecha em 3 dias")
    expect(one).toHaveTextContent("Fecha em 1 dia")
    expect(last).toHaveTextContent("Último dia para responder")
  })

  it("shows nothing when there is no survey to answer", () => {
    const { container } = render(<OpenSurveys surveys={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
