import { render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import type { Event } from "~types/database/entities.types"
import type { SystemCopy } from "~/business/cms/system-copy"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { studioCopy } from "~/test/studio-copy"
import { EventsContent } from "./dashboard-page"

const makeEvent = (overrides: Partial<Event>): Event =>
  ({
    id: "event-id",
    title: "Evento",
    emoji: "🎉",
    event_status: "Registration Open",
    event_type: "regular",
    location: "São Paulo",
    ticket_price: 12000,
    time_event_start: new Date("2030-08-23T22:00:00.000Z").toISOString(),
    is_applied: false,
    ...overrides,
  }) as Event

const renderContent = (props: {
  events: Event[]
  hasEverApplied: boolean
  canApplyDirectly?: boolean
  appliesAsStaff?: boolean
  cardPaymentsEnabled?: boolean
  text?: SystemCopy<keyof typeof dashboardSystemCopyPage.fields>
}) => {
  const router = createMemoryRouter(
    [
      {
        path: "/dashboard",
        element: (
          <EventsContent
            events={props.events}
            hasEverApplied={props.hasEverApplied}
            canApplyDirectly={props.canApplyDirectly}
            appliesAsStaff={props.appliesAsStaff}
            cardPaymentsEnabled={props.cardPaymentsEnabled}
            text={props.text}
          />
        ),
      },
    ],
    { initialEntries: ["/dashboard"] },
  )

  return render(<RouterProvider router={router} />)
}

describe("Dashboard sections", () => {
  it("links to the Rules from the applied events heading", () => {
    renderContent({ events: [], hasEverApplied: true })

    expect(
      screen.getByRole("link", { name: "Ler regras e acordos" }),
    ).toHaveAttribute("href", "/dashboard/regras")
  })

  it("shows the banner to someone who never applied to an event", () => {
    renderContent({ events: [], hasEverApplied: false })

    expect(
      screen.getByText(
        "Mas ter conta não te coloca em nenhuma festa. Escolha um evento abaixo e envie sua candidatura.",
      ),
    ).toBeInTheDocument()
  })

  it("hides the banner from someone who has applied before", () => {
    renderContent({ events: [], hasEverApplied: true })

    expect(
      screen.queryByText(
        "Mas ter conta não te coloca em nenhuma festa. Escolha um evento abaixo e envie sua candidatura.",
      ),
    ).not.toBeInTheDocument()
  })

  it("forwards the card-payments flag to the event cards", () => {
    renderContent({
      events: [makeEvent({ is_applied: false, ticket_price: 12000 })],
      hasEverApplied: true,
      cardPaymentsEnabled: true,
    })

    expect(screen.getByText("no Pix · economize 10%")).toBeInTheDocument()
    expect(screen.getByText("R$ 108,00")).toBeInTheDocument()
  })

  it("always renders the applied section, with an empty state", () => {
    renderContent({ events: [], hasEverApplied: true })

    expect(
      screen.getByRole("heading", { name: "Eventos em que você se candidatou" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Você não tem nenhuma candidatura no momento."),
    ).toBeInTheDocument()
  })

  it("lists an applied event only in the applied section", () => {
    renderContent({
      events: [
        makeEvent({ id: "applied-event", title: "Festa Inscrita", is_applied: true }),
        makeEvent({ id: "other-event", title: "Festa Disponível" }),
      ],
      hasEverApplied: true,
    })

    expect(screen.getAllByText("Festa Inscrita")).toHaveLength(1)
    expect(screen.getByTestId("event-card-applied")).toHaveTextContent(
      "Festa Inscrita",
    )
    expect(screen.getByTestId("event-card-available")).toHaveTextContent(
      "Festa Disponível",
    )
  })

  it("keeps an applied event in the applied section after registration closes", () => {
    renderContent({
      events: [
        makeEvent({
          id: "applied-closed-event",
          title: "Festa Encerrada",
          is_applied: true,
          event_status: "Registration Closed",
        }),
      ],
      hasEverApplied: true,
    })

    expect(screen.getByTestId("event-card-applied")).toHaveTextContent(
      "Festa Encerrada",
    )
    expect(screen.queryByTestId("event-card-available")).not.toBeInTheDocument()
  })

  it("shows an empty state when there are no available events", () => {
    renderContent({
      events: [makeEvent({ id: "applied-event", is_applied: true })],
      hasEverApplied: true,
    })

    expect(
      screen.getByText("Nenhum evento por aqui no momento."),
    ).toBeInTheDocument()
  })
})

describe("EventsContent — direct application", () => {
  it("offers the direct application on an open event to whoever may apply directly", () => {
    renderContent({
      events: [makeEvent({ id: "open-event" })],
      hasEverApplied: true,
      canApplyDirectly: true,
    })

    expect(screen.getByText("Candidatura direta")).toBeInTheDocument()
  })

  it("offers nothing of the sort to anyone else", () => {
    renderContent({
      events: [makeEvent({ id: "open-event" })],
      hasEverApplied: true,
    })

    expect(screen.getByText(/Me candidatar/i)).toBeInTheDocument()
    expect(
      screen.queryByText("Candidatura direta"),
    ).not.toBeInTheDocument()
  })
})

describe("EventsContent — staff", () => {
  const closedEvent = makeEvent({
    id: "closed-event",
    event_status: "Registration Closed",
  })

  it("offers a closed event to whoever applies as staff", () => {
    renderContent({
      events: [closedEvent],
      hasEverApplied: true,
      appliesAsStaff: true,
    })

    expect(screen.getByText(/Me candidatar/i)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Candidaturas encerradas/i }),
    ).not.toBeInTheDocument()
  })

  it("keeps a closed event closed to anyone else", () => {
    renderContent({ events: [closedEvent], hasEverApplied: true })

    expect(
      screen.getByRole("button", { name: /Candidaturas encerradas/i }),
    ).toBeDisabled()
  })
})

describe("EventsContent — texts", () => {
  it("shows the texts published in the Studio", () => {
    renderContent({
      events: [],
      hasEverApplied: false,
      text: studioCopy(dashboardSystemCopyPage),
    })

    for (const key of [
      "welcomeTitle",
      "welcomeBody",
      "appliedHeading",
      "emptyApplied",
      "availableHeading",
      "emptyAvailable",
    ]) {
      expect(screen.getByText(`Studio: ${key}`)).toBeInTheDocument()
    }
  })
})
