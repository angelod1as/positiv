import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { adminDashboardCopy, likertProgressCopy } from "~/copy/admin"
import paths from "~/lib/paths"

vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router")
  return {
    ...actual,
    Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
    useNavigate: () => vi.fn(),
  }
})

vi.mock("~/components/organisms/event-card/event-card", () => ({
  EventCard: ({
    event,
    children,
  }: {
    event: { title: string }
    children?: React.ReactNode
  }) => (
    <article data-testid="event-card" aria-label={event.title}>
      {children}
    </article>
  ),
}))

vi.mock("~/components/organisms/tables/admin/recent-feedbacks-table", () => ({
  RecentFeedbacksTable: () => <div data-testid="recent-feedbacks-table" />,
}))

vi.mock("~/components/ui/button", () => ({
  Button: ({ children }: { children: React.ReactNode; asChild?: boolean }) => (
    <>{children}</>
  ),
}))

vi.mock("~/components/ui/separator", () => ({
  Separator: () => <hr />,
}))

import type { Route } from "./+types/dashboard-page"
import AdminDashboard from "./dashboard-page"

type LoaderData = Route.ComponentProps["loaderData"]

const anEvent = (
  overrides: Partial<LoaderData["eventsInProgress"][number]> = {},
) =>
  ({
    id: "event-1",
    title: "Festa aberta",
    emoji: "🎉",
    event_status: "Registration Open",
    time_event_start: "2024-03-01T10:00:00",
    applications: 40,
    accepted: 25,
    paid: 18,
    ...overrides,
  }) as LoaderData["eventsInProgress"][number]

const props = (
  overrides: Partial<LoaderData> = {},
): Route.ComponentProps => ({
  loaderData: {
    eventsInProgress: [],
    pendingProfiles: 0,
    recentFeedbacks: [] as LoaderData["recentFeedbacks"],
    cardPaymentsEnabled: false,
    likertRespondents: {
      everyone: { answered: 6, total: 1186 },
      veterans: { answered: 6, total: 457 },
    },
    ...overrides,
  },
  params: {},
  matches: [] as unknown as Route.ComponentProps["matches"],
})

describe("AdminDashboard", () => {
  describe("events in progress", () => {
    it("is called events in progress, since closed registrations count too", () => {
      render(
        <AdminDashboard
          {...props({
            eventsInProgress: [
              anEvent(),
              anEvent({
                id: "event-2",
                title: "Festa fechada",
                event_status: "Registration Closed",
              }),
            ],
          })}
        />,
      )

      expect(
        screen.getByRole("heading", {
          name: adminDashboardCopy.inProgress.title,
        }),
      ).toBeInTheDocument()
      expect(screen.getAllByTestId("event-card")).toHaveLength(2)
    })

    it("shows every event in progress, not only the first three", () => {
      const events = Array.from({ length: 5 }, (_, index) =>
        anEvent({ id: `event-${index}`, title: `Festa ${index}` }),
      )

      render(<AdminDashboard {...props({ eventsInProgress: events })} />)

      expect(screen.getAllByTestId("event-card")).toHaveLength(5)
    })

    it("gives each event its applications, accepted and paid", () => {
      render(<AdminDashboard {...props({ eventsInProgress: [anEvent()] })} />)

      const card = screen.getByRole("article", { name: "Festa aberta" })
      const numbers = within(card).getByRole("list", {
        name: adminDashboardCopy.inProgress.numbersLabel,
      })
      const items = within(numbers)
        .getAllByRole("listitem")
        .map((item) => item.textContent)

      expect(items).toEqual([
        `${adminDashboardCopy.inProgress.applications}40`,
        `${adminDashboardCopy.inProgress.accepted}25`,
        `${adminDashboardCopy.inProgress.paid}18`,
      ])
    })

    it("says so when no event is in progress", () => {
      render(<AdminDashboard {...props()} />)

      expect(
        screen.getByText(adminDashboardCopy.inProgress.empty),
      ).toBeInTheDocument()
      expect(screen.queryByTestId("event-card")).not.toBeInTheDocument()
    })
  })

  describe("profiles pending approval", () => {
    it("says how many are waiting and links to Perfis", () => {
      render(<AdminDashboard {...props({ pendingProfiles: 12 })} />)

      expect(
        screen.getByRole("heading", {
          name: adminDashboardCopy.pendingProfiles.title,
        }),
      ).toBeInTheDocument()
      expect(
        screen.getByText(adminDashboardCopy.pendingProfiles.count(12)),
      ).toBeInTheDocument()
      expect(
        screen.getByRole("link", {
          name: adminDashboardCopy.pendingProfiles.cta,
        }),
      ).toHaveAttribute("href", paths.admin.ADMIN_PARTICIPANTS)
    })

    it("speaks of one profile in the singular", () => {
      expect(adminDashboardCopy.pendingProfiles.count(1)).toBe(
        "1 perfil esperando aprovação",
      )
      expect(adminDashboardCopy.pendingProfiles.count(0)).toBe(
        "Nenhum perfil esperando aprovação",
      )
      expect(adminDashboardCopy.pendingProfiles.count(1234)).toBe(
        "1.234 perfis esperando aprovação",
      )
    })
  })

  it("shows how many have answered the Likert scale", () => {
    render(<AdminDashboard {...props()} />)

    expect(
      screen.getByRole("heading", { name: likertProgressCopy.title }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("group", { name: likertProgressCopy.everyone }),
    ).toBeInTheDocument()
  })

  describe("recent feedbacks", () => {
    it("lists them with a link to all feedbacks", () => {
      render(
        <AdminDashboard
          {...props({
            recentFeedbacks: [
              { id: "feedback-1" },
            ] as LoaderData["recentFeedbacks"],
          })}
        />,
      )

      expect(screen.getByTestId("recent-feedbacks-table")).toBeInTheDocument()
      expect(
        screen.getByRole("link", {
          name: adminDashboardCopy.recentFeedbacks.cta,
        }),
      ).toHaveAttribute("href", paths.admin.ADMIN_FEEDBACKS)
    })

    it("says so when there are none", () => {
      render(<AdminDashboard {...props()} />)

      expect(
        screen.getByText(adminDashboardCopy.recentFeedbacks.empty),
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId("recent-feedbacks-table"),
      ).not.toBeInTheDocument()
    })
  })

  it("shows the sections in order: events, pending profiles, Likert, feedbacks", () => {
    render(<AdminDashboard {...props()} />)

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent)

    expect(headings).toEqual([
      adminDashboardCopy.inProgress.title,
      adminDashboardCopy.pendingProfiles.title,
      likertProgressCopy.title,
      adminDashboardCopy.recentFeedbacks.title,
    ])
  })

  it("leaves the full events table, recent profiles, settings and numbers to the menu", () => {
    render(<AdminDashboard {...props()} />)

    expect(screen.queryByText("Todos os eventos")).not.toBeInTheDocument()
    expect(screen.queryByText("Perfis recentes")).not.toBeInTheDocument()
    expect(screen.queryByText("Configurações")).not.toBeInTheDocument()
    expect(screen.queryByText("Números e métricas")).not.toBeInTheDocument()
  })
})
