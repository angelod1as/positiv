import { describe, expect, it } from "vitest"
import { homepageCopy } from "~/copy/homepage"
import routes from "~/lib/paths"
import { renderWithRouter, screen, within } from "~/test/test-utils"
import type { Event } from "~types/database/entities.types"
import { NextEvents } from "./next-events"

const { nextEvents } = homepageCopy

const content = {
  title: "Próximos Eventos",
  subtitle: "Subtítulo do editor.",
  count: 3,
}

const asRendered = (markdown: string) => markdown.replaceAll("**", "")

const event: Event = {
  id: "event-1",
  title: "Encontro de verão",
  emoji: "🎉",
  time_event_start: "2026-12-25T20:00:00-03:00",
  time_event_end: "2026-12-26T04:00:00-03:00",
  time_application_start: "2026-12-01T10:00:00-03:00",
  time_group_start: null,
  time_group_end: null,
  time_payment_start: null,
  time_payment_end: null,
  location: "São Paulo",
  ticket_price: null,
  event_status: "Registration Open",
  event_type: "regular",
  auto_publish: false,
  created_at: "2026-01-01T00:00:00Z",
  total_spots: null,
  listmonk_list_id: null,
  listmonk_list_synced_at: null,
}

const eventItem = (title: string) =>
  screen.getByRole("heading", { level: 3, name: title }).closest("li") as HTMLElement

describe("NextEvents", () => {
  it("renders the Editor's section title and subtitle", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Próximos Eventos" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Subtítulo do editor.")).toBeInTheDocument()
  })

  it("lists each event under its own heading, with its schedule", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    const item = eventItem("Encontro de verão")
    expect(
      within(item).getByText(
        nextEvents.schedule("25 de dezembro de 2026", "20h", "04h"),
      ),
    ).toBeInTheDocument()
  })

  it("shows the day and month on the date piece, which screen readers skip", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    const piece = within(eventItem("Encontro de verão")).getByTestId(
      "event-date",
    )
    expect(piece).toHaveTextContent("25dez")
    expect(piece).toHaveAttribute("aria-hidden", "true")
  })

  it("draws the date piece on the texture as the Malha mock does, with no dark shade", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    const piece = within(eventItem("Encontro de verão")).getByTestId(
      "event-date",
    )
    const texture = piece.querySelector(".bg-malha")
    expect(texture).toHaveClass("saturate-130", "brightness-104")
    expect(piece.querySelector(".bg-malha-dim")).toBeNull()
    expect(piece).not.toHaveClass("bg-malha-dim")
  })

  it("keeps the event but draws no date piece when its start is not set", () => {
    renderWithRouter(
      <NextEvents
        content={content}
        events={[{ ...event, time_event_start: null }]}
      />,
    )

    expect(
      within(eventItem("Encontro de verão")).queryByTestId("event-date"),
    ).toBeNull()
  })

  it("says the applications are open as plain text", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    expect(
      screen.getByText(asRendered(nextEvents.registrationOpen)),
    ).toBeInTheDocument()
  })

  it("says when the applications open for an event not open yet", () => {
    renderWithRouter(
      <NextEvents
        content={content}
        events={[{ ...event, event_status: "Scheduled" }]}
      />,
    )

    const status = screen.getByText(
      asRendered(nextEvents.registrationOpensOn),
    ).parentElement
    expect(status).toHaveTextContent("01 de dezembro de 2026")
  })

  it("offers to apply, or says the visitor already applied", () => {
    renderWithRouter(
      <NextEvents
        content={content}
        events={[
          event,
          { ...event, id: "event-2", title: "Outro", is_applied: true },
        ]}
      />,
    )

    expect(
      within(eventItem("Encontro de verão")).getByRole("link", {
        name: nextEvents.apply,
      }),
    ).toHaveAttribute("href", routes.auth.LOGIN)
    expect(
      within(eventItem("Outro")).getByRole("link", {
        name: nextEvents.alreadyApplied,
      }),
    ).toHaveAttribute("href", routes.auth.LOGIN)
  })

  it("links to the sign-in to learn more", () => {
    renderWithRouter(<NextEvents content={content} events={[event]} />)

    expect(
      screen.getByRole("link", { name: nextEvents.learnMore }),
    ).toHaveAttribute("href", routes.auth.LOGIN)
  })

  it("shows the Editor's coming-soon text when there is no event", () => {
    renderWithRouter(
      <NextEvents
        content={{ ...content, comingSoon: "Logo tem festa." }}
        events={[]}
      />,
    )

    expect(screen.getByText("Logo tem festa.")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })

  it("falls back to the default text when the Editor left none", () => {
    renderWithRouter(<NextEvents content={content} events={[]} />)

    expect(screen.getByText(nextEvents.empty)).toBeInTheDocument()
  })
})
