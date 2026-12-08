import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { DashboardEvent } from "~/components/organisms/tables/admin/events-table"

const events: DashboardEvent[] = [
  {
    id: "event-1",
    title: "Festa de Verão",
    emoji: "🎉",
    event_status: "Registration Open",
    time_event_start: "2027-01-10T22:00:00",
  },
  {
    id: "event-2",
    title: "Festa de Inverno",
    emoji: "❄️",
    event_status: "Scheduled",
    time_event_start: "2027-07-10T22:00:00",
  },
]

vi.mock("~/business/event/event.server", () => ({
  getEventsForDashboard: vi.fn(async () => events),
}))

vi.mock("~/components/organisms/tables/admin/events-table", () => ({
  AdminDashboardEventsTable: ({ events }: { events: DashboardEvent[] }) => (
    <ul data-testid="events-table">
      {events.map((event) => (
        <li key={event.id}>{event.title}</li>
      ))}
    </ul>
  ),
}))

import type { Route } from "./+types/events-page"
import EventsPage, { loader } from "./events-page"

describe("Admin events page", () => {
  it("loads every event instead of sending the admin to the dashboard", async () => {
    const result = await loader()

    expect(result).toEqual({ events })
  })

  it("lists every event under the Eventos heading", () => {
    render(
      <EventsPage
        {...({ loaderData: { events } } as unknown as Route.ComponentProps)}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 1, name: "Eventos" }),
    ).toBeInTheDocument()
    expect(screen.getByTestId("events-table")).toHaveTextContent(
      "Festa de Verão",
    )
    expect(screen.getByTestId("events-table")).toHaveTextContent(
      "Festa de Inverno",
    )
  })
})
