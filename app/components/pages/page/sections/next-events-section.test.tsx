import { describe, expect, it } from "vitest"
import { homepageCopy } from "~/copy/homepage"
import { renderWithRouter, screen } from "~/test/test-utils"
import type { Event } from "~types/database/entities.types"
import { NextEventsSection } from "./next-events-section"

const content = {
  title: "Agenda do editor",
  subtitle: "Subtítulo do editor.",
  count: 3,
}

const asRendered = (markdown: string) => markdown.replaceAll("**", "")

const baseEvent: Event = {
  id: "test-event-id",
  title: "Test Event",
  emoji: "🎉",
  time_event_start: "2025-12-25T20:00:00-03:00",
  time_event_end: "2025-12-26T04:00:00-03:00",
  time_application_start: "2025-12-01T10:00:00-03:00",
  time_group_start: null,
  time_group_end: null,
  time_payment_start: null,
  time_payment_end: null,
  location: "Test Location",
  ticket_price: null,
  event_status: "Registration Open",
  event_type: "regular",
  auto_publish: false,
  created_at: "2025-01-01T00:00:00Z",
  total_spots: null,
  listmonk_list_id: null,
  listmonk_list_synced_at: null,
}

describe("NextEventsSection", () => {
  it("should render the Editor's section title and subtitle", () => {
    renderWithRouter(
      <NextEventsSection content={content} events={[baseEvent]} />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "Agenda do editor" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Subtítulo do editor.")).toBeInTheDocument()
  })

  it("should render the event title", () => {
    renderWithRouter(
      <NextEventsSection content={content} events={[baseEvent]} />,
    )

    expect(screen.getByText("Test Event")).toBeInTheDocument()
  })

  it("should show open registration message when event is open", () => {
    renderWithRouter(
      <NextEventsSection content={content} events={[baseEvent]} />,
    )

    expect(
      screen.getByText(asRendered(homepageCopy.nextEvents.registrationOpen))
        .tagName,
    ).toBe("STRONG")
  })

  it("should show scheduled message when event is not open", () => {
    const scheduledEvent = { ...baseEvent, event_status: "Scheduled" as const }
    renderWithRouter(
      <NextEventsSection content={content} events={[scheduledEvent]} />,
    )

    expect(
      screen.getByText(asRendered(homepageCopy.nextEvents.registrationOpensOn))
        .tagName,
    ).toBe("STRONG")
  })

  it("should not badge a legacy BDSM event", () => {
    const bdsmEvent = { ...baseEvent, event_type: "bdsm" as const }
    renderWithRouter(
      <NextEventsSection content={content} events={[bdsmEvent]} />,
    )

    expect(screen.queryByText("Edição BDSM")).not.toBeInTheDocument()
  })

  it("should render multiple events", () => {
    const events = [
      baseEvent,
      { ...baseEvent, id: "event-2", title: "Second Event" },
    ]
    renderWithRouter(<NextEventsSection content={content} events={events} />)

    expect(screen.getByText("Test Event")).toBeInTheDocument()
    expect(screen.getByText("Second Event")).toBeInTheDocument()
  })

  it("should show the Editor's coming-soon notice when there are no events", () => {
    const withNotice = { ...content, comingSoon: "Agenda chegando logo." }
    renderWithRouter(<NextEventsSection content={withNotice} events={[]} />)

    expect(screen.getByText("Agenda chegando logo.")).toBeInTheDocument()
    expect(
      screen.queryByText(homepageCopy.nextEvents.empty),
    ).not.toBeInTheDocument()
  })

  it("should fall back to the default coming-soon notice when the Editor wrote none", () => {
    renderWithRouter(<NextEventsSection content={content} events={[]} />)

    expect(screen.getByText(homepageCopy.nextEvents.empty)).toBeInTheDocument()
  })

  it("should fall back to the default coming-soon notice when the Editor left it blank", () => {
    const blank = { ...content, comingSoon: "   " }
    renderWithRouter(<NextEventsSection content={blank} events={[]} />)

    expect(screen.getByText(homepageCopy.nextEvents.empty)).toBeInTheDocument()
  })

  it("should not show a coming-soon notice when there are events", () => {
    renderWithRouter(
      <NextEventsSection content={content} events={[baseEvent]} />,
    )

    expect(
      screen.queryByText(homepageCopy.nextEvents.empty),
    ).not.toBeInTheDocument()
  })

  it("should lay the cards three per row from tablet up, centring the rest", () => {
    renderWithRouter(
      <NextEventsSection content={content} events={[baseEvent]} />,
    )

    const card = screen.getByText("Test Event").closest(".max-w-md")

    expect(card).toHaveClass("md:flex-none", "md:w-[calc((100%-2rem)/3)]")
    expect(card?.parentElement).toHaveClass(
      "flex-col",
      "md:flex-row",
      "md:flex-wrap",
      "md:w-full",
      "md:max-w-[88rem]",
      "justify-center",
    )
  })
})
