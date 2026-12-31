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

  it("shows the share of the applications for accepted, none for applications", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={21} didNotRespond={6} paid={12} capacity={137} />,
    )

    expect(numberFor("Aceites no processo")).toHaveTextContent("50% das candidaturas")
    expect(numberFor("Candidaturas")).not.toHaveTextContent("%")
  })

  // WEB-187: paid against the accepted, so the card reaches 100% once
  // everyone accepted is in.
  it("shows paid as a share of the accepted in the process", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={16} didNotRespond={6} paid={12} capacity={137} />,
    )

    expect(numberFor("Pagos")).toHaveTextContent("75% dos aceites")
    expect(numberFor("Pagos")).not.toHaveTextContent("candidaturas")
  })

  it("gives paid no share when nobody is accepted yet", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={0} didNotRespond={6} paid={0} capacity={137} />,
    )

    expect(numberFor("Pagos")).not.toHaveTextContent("%")
  })

  it("shows how much of the capacity is filled by paid people", () => {
    render(
      <EventNumbers applications={42} acceptedInProcess={21} didNotRespond={6} paid={12} capacity={48} />,
    )

    expect(numberFor("Lotação")).toHaveTextContent("25% da lotação preenchida")
  })

  it("gives no capacity share without capacity or without payment access", () => {
    const { unmount } = render(
      <EventNumbers applications={42} acceptedInProcess={21} didNotRespond={6} paid={12} capacity={null} />,
    )
    expect(numberFor("Lotação")).not.toHaveTextContent("%")
    unmount()

    render(
      <EventNumbers applications={42} acceptedInProcess={21} didNotRespond={6} paid={null} capacity={48} />,
    )
    expect(numberFor("Lotação")).not.toHaveTextContent("%")
  })

  it("gives no application share on any card when there are no applications", () => {
    render(
      <EventNumbers applications={0} acceptedInProcess={0} didNotRespond={0} paid={0} capacity={null} />,
    )

    expect(numberFor("Aceites no processo")).not.toHaveTextContent("%")
    expect(numberFor("Pagos")).not.toHaveTextContent("%")
  })
})
