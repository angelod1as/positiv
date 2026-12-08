import { describe, expect, it } from "vitest"
import { render, screen, within } from "~/test/test-utils"
import { formatCurrency } from "~/lib/helpers/format-currency"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { EventHeader } from "./event-header"

const event = {
  title: "Rapa do Tacho",
  emoji: "🎉",
  time_event_start: "2027-03-17T13:45:00.000Z",
  location: "Motel Harmony",
  ticket_price: 9589,
}

describe("EventHeader", () => {
  it("names the event in the page heading", () => {
    render(<EventHeader event={event} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "🎉 Rapa do Tacho" }),
    ).toBeInTheDocument()
  })

  it("gives the date, place and price under the title", () => {
    render(<EventHeader event={event} />)

    const facts = screen.getByRole("list", { name: "Sobre o evento" })
    expect(
      within(facts).getByText(
        formatDateTime(event.time_event_start, "long").full ?? "",
      ),
    ).toBeInTheDocument()
    expect(within(facts).getByText("Motel Harmony")).toBeInTheDocument()
    expect(within(facts).getByText(formatCurrency(9589))).toBeInTheDocument()
  })

  it("leaves out the place and price an event does not have yet", () => {
    render(
      <EventHeader event={{ ...event, location: null, ticket_price: null }} />,
    )

    const facts = screen.getByRole("list", { name: "Sobre o evento" })
    expect(within(facts).getAllByRole("listitem")).toHaveLength(1)
  })

  it("puts the actions it is given beside the title", () => {
    render(
      <EventHeader event={event}>
        <button type="button">Editar</button>
      </EventHeader>,
    )

    expect(screen.getByRole("button", { name: "Editar" })).toBeInTheDocument()
  })
})
