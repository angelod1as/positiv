import { describe, expect, it } from "vitest"
import { render, screen, within } from "~/test/test-utils"
import { EventNumbers } from "./event-numbers"

const numberFor = (label: string) => {
  const item = within(
    screen.getByRole("list", { name: "Números do evento" }),
  )
    .getAllByRole("listitem")
    .find((candidate) => within(candidate).queryByText(label))
  if (!item) throw new Error(`No number labelled ${label}`)
  return item
}

describe("EventNumbers", () => {
  it("shows applications, accepted in the process, paid and capacity", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={23} didNotRespond={6} paid={12} capacity={137} />,
    )

    expect(numberFor("Candidaturas")).toHaveTextContent("42")
    expect(numberFor("Aceites no processo")).toHaveTextContent("23")
    expect(numberFor("Pagos")).toHaveTextContent("12")
    expect(numberFor("Lotação")).toHaveTextContent("137")
  })

  it("leaves paid out for someone who cannot see payments", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={23} didNotRespond={6} paid={null} capacity={137} />,
    )

    expect(screen.queryByText("Pagos")).not.toBeInTheDocument()
    expect(
      within(screen.getByRole("list", { name: "Números do evento" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(4)
  })

  it("marks a capacity that was never set", () => {
    render(
      <EventNumbers applications={0} acceptedInProcess={0} didNotRespond={0} paid={0} capacity={null} />,
    )

    expect(numberFor("Lotação")).toHaveTextContent("—")
  })

  it("shows how many did not respond and their share of the applications", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={23} didNotRespond={6} paid={12} capacity={137} />,
    )

    expect(numberFor("Não responderam")).toHaveTextContent("6")
    expect(numberFor("Não responderam")).toHaveTextContent("14%")
  })

  it("gives no share when the event has no applications", () => {
    render(
      <EventNumbers applications={0} acceptedInProcess={0} didNotRespond={0} paid={0} capacity={null} />,
    )

    expect(numberFor("Não responderam")).toHaveTextContent("0")
    expect(numberFor("Não responderam")).not.toHaveTextContent("%")
  })
})
