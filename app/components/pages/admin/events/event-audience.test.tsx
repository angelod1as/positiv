import { describe, expect, it } from "vitest"
import { renderWithDataRouter, screen } from "~/test/test-utils"
import type { Demographics } from "~/business/reporting/demographics/demographics"
import { EventAudience } from "./event-audience"

describe("EventAudience", () => {
  it("says the audience comes once the event is completed", () => {
    renderWithDataRouter(
      <EventAudience
        eventId="event-1"
        eventStatus="Registration Open"
        demographics={null}
      />,
    )

    expect(
      screen.getByText(
        "O perfil do público aparece quando o evento for concluído.",
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Atualizar Demografia" }),
    ).not.toBeInTheDocument()
  })

  it("offers the count on a completed event nobody has counted yet", () => {
    renderWithDataRouter(
      <EventAudience
        eventId="event-1"
        eventStatus="Completed"
        demographics={null}
      />,
    )

    expect(
      screen.getByRole("button", { name: "Atualizar Demografia" }),
    ).toBeInTheDocument()
  })

  it("shows the counted audience of a completed event", () => {
    const demographics = {
      total: 10,
      veteran: { yes: 40, no: 60 },
      gender: { cis: 50, trans: 50, other: { percentage: 0, values: [] } },
      orientation: {
        straight: 25,
        biPan: 25,
        homo: 25,
        aceDemi: 25,
        other: { percentage: 0, values: [] },
      },
      race_color: {
        yellow: 20,
        white: 20,
        indigenous: 20,
        brown: 20,
        black: 20,
        other: { percentage: 0, values: [] },
      },
      age: { min: 20, average: 30, max: 40 },
    } as unknown as Demographics

    renderWithDataRouter(
      <EventAudience
        eventId="event-1"
        eventStatus="Completed"
        demographics={demographics}
      />,
    )

    expect(screen.getByRole("heading", { name: "Geral" })).toBeInTheDocument()
  })
})
