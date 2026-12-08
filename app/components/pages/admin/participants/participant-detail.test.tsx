import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { paymentsCopy } from "~/copy/payments"
import { render, screen, within } from "~/test/test-utils"
import { ParticipantDetail } from "./participant-detail"

vi.mock("~/components/pages/admin/participants/basic-data", () => ({
  BasicData: () => <div data-testid="basic-data">Basic Data Component</div>,
}))

vi.mock(
  "~/components/pages/admin/participants/participant-vs-event-data",
  () => ({
    ParticipantVsEventData: ({ showPayment }: { showPayment?: boolean }) => (
      <div
        data-testid="participant-vs-event-data"
        data-show-payment={String(showPayment)}
      >
        Participant Vs Event Data Component
      </div>
    ),
  }),
)

vi.mock(
  "~/components/pages/admin/participants/participant-event-history",
  () => ({
    ParticipantEventHistory: ({ showPayments }: { showPayments?: boolean }) => (
      <div
        data-testid="participant-event-history"
        data-show-payments={String(showPayments)}
      >
        Participant Event History Component
      </div>
    ),
  }),
)

const mockProfile = {
  id: "profile-1",
  profile_id: "profile-1",
  full_name: "João Silva",
  social_name: "João",
  date_of_birth: "1990-01-01",
  is_veteran: true,
  email: "joao@test.com",
  gender: ["homem cis"],
  orientation: ["heterossexual"],
  pronouns: "ele/dele",
  phone: "11999999999",
  cpf: "12345678900",
  rg: "123456789",
  rg_issuer: "SSP",
  where_lives: "São Paulo",
  how_came_to_us: "Amigos",
  approved_to_attend: "approved",
  flag: "none",
  flag_notes: null,
  event_id: "event-1",
  application_status: "finalised",
  attendance_status: "attended",
  slot_type: "regular",
  admin_notes: null,
  was_admin_skipped_last_event: false,
  attended_events_count: 5,
}

const mockCurrentEventData = {
  id: "ep-1",
  profile_id: "profile-1",
  event_id: "event-1",
  event_title: "Workshop de Cordas",
  event_emoji: "🌱",
  is_veteran: true,
  approved_to_attend: "approved",
  application_status: "finalised",
  attendance_status: "attended",
  slot_type: "regular",
  admin_notes: null,
}

const mockFullHistory = [
  {
    id: "ep-2",
    profile_id: "profile-1",
    event_id: "event-2",
    event_title: "Previous Event",
    event_emoji: "💬",
    time_event_start: "2024-02-15T14:00:00",
    is_veteran: true,
    approved_to_attend: "approved",
    application_status: "finalised",
    attendance_status: "attended",
    slot_type: "regular",
    admin_notes: null,
  },
]

const createTestRouter = (element: React.ReactElement) => {
  return createMemoryRouter([{ path: "/", element }])
}

describe("ParticipantDetail", () => {
  describe("Profile-only mode (no currentEvent)", () => {
    it("should display participant name and age", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/João, \d+/)).toBeInTheDocument()
    })

    it("should NOT display event info when currentEvent is not provided", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.queryByText(/No evento/)).not.toBeInTheDocument()
    })

    it("should NOT render ParticipantVsEventData when currentEvent is not provided", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.queryByTestId("participant-vs-event-data"),
      ).not.toBeInTheDocument()
    })

    it("should always render BasicData component", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByTestId("basic-data")).toBeInTheDocument()
    })

    it("should render ParticipantEventHistory when fullHistory has items", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={mockFullHistory as never}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByTestId("participant-event-history")).toBeInTheDocument()
    })

    it("should NOT render ParticipantEventHistory when fullHistory is empty", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.queryByTestId("participant-event-history"),
      ).not.toBeInTheDocument()
    })
  })

  describe("Likert", () => {
    const neverAnswered: never[] = []

    it("shows the scale on the profile page even without past events", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          likert={neverAnswered}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.getByRole("heading", { name: "Escala de Likert" }),
      ).toBeInTheDocument()
      expect(
        screen.getByText("Esta pessoa ainda não respondeu a escala."),
      ).toBeInTheDocument()
    })

    it("shows the scale on the event participant page", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          likert={neverAnswered}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.getByRole("heading", { name: "Escala de Likert" }),
      ).toBeInTheDocument()
    })

    it("leaves the scale out when the page loads none", () => {
      const router = createTestRouter(
        <ParticipantDetail profile={mockProfile as never} fullHistory={[]} />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.queryByRole("heading", { name: "Escala de Likert" }),
      ).not.toBeInTheDocument()
    })
  })

  describe("Payments", () => {
    const payments = {
      payments: [],
      totals: {
        paid_gross: 0,
        refunded: 0,
        net: 0,
        payment_status: null,
        active_payment_id: null,
      },
      active: null,
    }

    it("lets the approval and payment controls wrap on a narrow screen", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          payments={payments as never}
          showPayments
        />,
      )
      render(<RouterProvider router={router} />)

      const paymentButton = screen.getByRole("button", {
        name: paymentsCopy.manage.trigger,
      })
      expect(paymentButton.parentElement).toHaveClass("flex-wrap")
    })

    it("should open the payment modal from the event mode button", async () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          payments={payments as never}
          showPayments
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

      await userEvent.click(
        screen.getByRole("button", { name: paymentsCopy.manage.trigger }),
      )

      expect(
        within(screen.getByRole("dialog")).getByText(
          "Nenhum pagamento registrado.",
        ),
      ).toBeInTheDocument()
    })

    it("should keep no payment modal mounted while it is closed", () => {
      // A mounted modal keeps its fetcher, and with it the error from the last
      // failed attempt — which would greet the next admin to open it.
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          payments={payments as never}
          showPayments
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      expect(
        screen.queryByText("Nenhum pagamento registrado."),
      ).not.toBeInTheDocument()
    })

    const paidHistory = [
      {
        ...mockFullHistory[0],
        time_event_start: "2026-02-15T14:00:00",
        payment_status: "paid",
        paid_gross: 22000,
        net: 22000,
        refunded: 0,
      },
    ]

    it("should show money to a person who handles payments", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={paidHistory as never}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          payments={payments as never}
          showPayments
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Resumo Financeiro")).toBeInTheDocument()
      expect(
        screen.getByTestId("participant-event-history"),
      ).toHaveAttribute("data-show-payments", "true")
      expect(
        screen.getByTestId("participant-vs-event-data"),
      ).toHaveAttribute("data-show-payment", "true")
    })

    it("should show no money to a person who does not handle payments", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={paidHistory as never}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
          payments={payments as never}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.queryByText("Resumo Financeiro")).not.toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: paymentsCopy.manage.trigger }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByTestId("participant-event-history"),
      ).toHaveAttribute("data-show-payments", "false")
      expect(
        screen.getByTestId("participant-vs-event-data"),
      ).toHaveAttribute("data-show-payment", "false")
    })

    it("should not offer the payment modal outside an event", () => {
      const router = createTestRouter(
        <ParticipantDetail profile={mockProfile as never} fullHistory={[]} />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.queryByRole("button", { name: paymentsCopy.manage.trigger }),
      ).not.toBeInTheDocument()
    })
  })

  describe("Event mode (with currentEvent)", () => {
    it("should display event info when currentEvent is provided", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/No evento/)).toBeInTheDocument()
      expect(screen.getByText(/🌱 Workshop de Cordas/)).toBeInTheDocument()
    })

    it("should render ParticipantVsEventData when currentEvent is provided", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(
        screen.getByTestId("participant-vs-event-data"),
      ).toBeInTheDocument()
    })

    it("should wrap ParticipantVsEventData in a Card in event mode", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
        />,
      )
      render(<RouterProvider router={router} />)

      const eventData = screen.getByTestId("participant-vs-event-data")
      const card = eventData.closest('[data-slot="card"]')
      expect(card).toBeInTheDocument()
    })

    it("should render side-by-side layout container in event mode", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
        />,
      )
      render(<RouterProvider router={router} />)

      const basicData = screen.getByTestId("basic-data")
      const gridContainer = basicData.closest(".grid")
      expect(gridContainer).toBeInTheDocument()
    })

    it("should render ParticipantVsEventData BEFORE BasicData in DOM for mobile-first layout", () => {
      const router = createTestRouter(
        <ParticipantDetail
          profile={mockProfile as never}
          fullHistory={[]}
          currentEvent={{
            data: mockCurrentEventData as never,
            eventId: "event-1",
          }}
        />,
      )
      render(<RouterProvider router={router} />)

      const eventData = screen.getByTestId("participant-vs-event-data")
      const basicData = screen.getByTestId("basic-data")

      expect(
        eventData.compareDocumentPosition(basicData) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })
  })

  describe("Edge cases", () => {
    it("should use full_name when social_name is not available", () => {
      const profileWithoutSocialName = {
        ...mockProfile,
        social_name: null,
      }
      const router = createTestRouter(
        <ParticipantDetail
          profile={profileWithoutSocialName as never}
          fullHistory={[]}
        />,
      )
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/João Silva, \d+/)).toBeInTheDocument()
    })
  })
})
