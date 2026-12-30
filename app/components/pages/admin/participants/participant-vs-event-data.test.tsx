import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { EventParticipantWithEvent } from "~types/database/entities.types"
import { ParticipantVsEventData } from "./participant-vs-event-data"

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const createMockFetcher = (data?: { success: boolean; intent?: string; errors?: Record<string, string[]> }) => ({
  submit: vi.fn(),
  state: "idle" as const,
  formData: undefined,
  data,
  formAction: undefined,
  formMethod: undefined,
  formEncType: undefined,
  text: undefined,
  json: undefined,
  key: "",
  Form: () => null,
  load: vi.fn(),
})

let mockFetcher = createMockFetcher()

vi.mock("react-router", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-router")>()
  return {
    ...original,
    useFetcher: () => mockFetcher,
  }
})

const mockEventParticipant: EventParticipantWithEvent = {
  id: "123",
  event_id: "event-123",
  profile_id: "profile-123",
  application_date: "2024-01-01",
  application_status: "finalised",
  attendance_status: "pending",
  spot_type: "regular",
  paid_gross: 0,
  net: 0,
  refunded: 0,
  payment_status: null,
  active_payment_id: null,
  admin_general_notes: "Some admin notes",
  bond: "Test bond",
  companions: "Test companions",
  notes: "Test notes",
  referrals: "Test referrals",
  referred: "Test referred",
  event_ticket_price: 22000,
  event_title: "Test Event",
  event_emoji: "🎉",
  is_user_applied: true,
  cancellation_date: null,
  cancellation_reason: null,
  created_at: "2024-01-01",
  updated_at: "2024-01-01",
  was_selected_for_rotation: false,
  did_not_respond: false,
  rules_visited_at: null,
}

const createTestRouter = (
  eventParticipant: EventParticipantWithEvent,
  showPayment = true,
) => {
  return createMemoryRouter([
    {
      path: "/",
      element: (
        <ParticipantVsEventData
          eventParticipant={eventParticipant}
          showPayment={showPayment}
        />
      ),
    },
  ])
}

describe("ParticipantVsEventData", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetcher = createMockFetcher()
  })

  describe("No Salvar button - auto-save instead", () => {
    it("should NOT render a Salvar button", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.queryByRole("button", { name: /salvar/i })).not.toBeInTheDocument()
    })
  })

  describe("renders form fields", () => {
    it("should render attendance status select", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByLabelText(/status de presença/i)).toBeInTheDocument()
    })

    it("should render application status select", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByLabelText(/status da candidatura/i)).toBeInTheDocument()
    })

    it("should render spot type select", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByLabelText(/tipo de vaga/i)).toBeInTheDocument()
    })

    it("no longer offers the payment input or the paid checkbox", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.queryByLabelText(/^pagamento$/i)).not.toBeInTheDocument()
      expect(screen.queryByRole("checkbox", { name: /pago/i })).not.toBeInTheDocument()
    })

    it("shows what the participant paid, read-only", () => {
      const router = createTestRouter({
        ...mockEventParticipant,
        paid_gross: 22000,
        net: 21500,
        payment_status: "paid",
      })
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/R\$ 220,00/)).toBeInTheDocument()
      expect(screen.getByText(/Pago/)).toBeInTheDocument()
    })

    it("takes a refund out of what it reports, like the grid does", () => {
      const router = createTestRouter({
        ...mockEventParticipant,
        paid_gross: 22000,
        refunded: 5000,
        net: 17000,
        payment_status: "partially_refunded",
      })
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/R\$ 170,00/)).toBeInTheDocument()
      expect(screen.queryByText(/R\$ 220,00/)).not.toBeInTheDocument()
    })

    it("shows a settled zero as an amount, like the grid does", () => {
      const router = createTestRouter({
        ...mockEventParticipant,
        paid_gross: 0,
        net: 0,
        payment_status: "paid",
      })
      render(<RouterProvider router={router} />)

      expect(screen.getByText(/Pago.*R\$ 0,00/)).toBeInTheDocument()
    })

    it("shows no amount for a charge that was never collected", () => {
      const router = createTestRouter({
        ...mockEventParticipant,
        paid_gross: 0,
        net: 0,
        payment_status: "awaiting_payment",
      })
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Aguardando pagamento")).toBeInTheDocument()
      expect(screen.queryByText(/R\$ 0,00/)).not.toBeInTheDocument()
    })

    it("leaves the payment out for a person who does not handle payments", () => {
      const router = createTestRouter(
        { ...mockEventParticipant, paid_gross: 22000, payment_status: "paid" },
        false,
      )
      render(<RouterProvider router={router} />)

      expect(screen.queryByText("Pagamento")).not.toBeInTheDocument()
      expect(screen.queryByText(/Pago/)).not.toBeInTheDocument()
    })

    it("shows a dash when the ledger holds nothing for the participant", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByText("—")).toBeInTheDocument()
    })

    it("should render admin_general_notes textarea", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByLabelText(/notas gerais do evento/i)).toBeInTheDocument()
    })
  })

  describe("auto-save behavior", () => {
    it("should auto-save when attendance_status changes", async () => {
      const user = userEvent.setup()
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      const select = screen.getByLabelText(/status de presença/i)
      await user.click(select)

      // Use getAllByRole and select the first match to handle radix portal duplicates
      const options = await screen.findAllByRole("option", { name: /compareceu/i })
      await user.click(options[0])

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("attendance_status")).toBe("attended")
      expect(formData.get("intent")).toBe("update-event-participant")
    })

    it("should auto-save when spot_type changes", async () => {
      const user = userEvent.setup()
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      await user.click(screen.getByLabelText(/tipo de vaga/i))
      const options = await screen.findAllByRole("option", { name: "Social" })
      await user.click(options[0])

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("spot_type")).toBe("social")
    })

    it("should auto-save when was_selected_for_rotation is toggled", async () => {
      const user = userEvent.setup()
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      await user.click(screen.getByLabelText(/selecionado para rodízio/i))

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("was_selected_for_rotation")).toBe("true")
    })

    it("should auto-save when did_not_respond is toggled", async () => {
      const user = userEvent.setup()
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      await user.click(screen.getByLabelText(/não respondeu/i))

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("did_not_respond")).toBe("true")
    })

    it("shows the did_not_respond tick already set", () => {
      const router = createTestRouter({
        ...mockEventParticipant,
        did_not_respond: true,
      })
      render(<RouterProvider router={router} />)

      expect(screen.getByLabelText(/não respondeu/i)).toBeChecked()
    })

    it("should auto-save admin_general_notes on blur", async () => {
      const user = userEvent.setup()
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(/notas gerais do evento/i)
      await user.clear(textarea)
      await user.type(textarea, "New notes for this event")
      await user.tab()

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("admin_general_notes")).toBe("New notes for this event")
    })
  })

  describe("toast feedback", () => {
    it("should show success toast when save succeeds", async () => {
      mockFetcher = createMockFetcher({ success: true, intent: "update-event-participant" })

      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Dados atualizados com sucesso")
      })
    })

    it("should show error toast when save fails", async () => {
      mockFetcher = createMockFetcher({ success: false, intent: "update-event-participant" })

      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Erro ao salvar")
      })
    })
  })

  describe("displays participant responses", () => {
    it("should display bond response", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Test bond")).toBeInTheDocument()
    })

    it("should display companions response", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Test companions")).toBeInTheDocument()
    })

    it("should display notes response", () => {
      const router = createTestRouter(mockEventParticipant)
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Test notes")).toBeInTheDocument()
    })
  })

  describe("cancellation", () => {
    const withdrawn: EventParticipantWithEvent = {
      ...mockEventParticipant,
      is_user_applied: false,
      cancellation_date: "2026-10-24T17:00:00.000Z",
    }

    it("shows when the participant cancelled and why", () => {
      const router = createTestRouter({
        ...withdrawn,
        cancellation_reason: "Vou viajar nesse fim de semana",
      })
      render(<RouterProvider router={router} />)

      const alert = screen.getByRole("alert")
      expect(alert).toHaveTextContent(
        /Candidatura cancelada em 24 de outubro de 2026/,
      )
      expect(alert).toHaveTextContent("Motivo do cancelamento")
      expect(alert).toHaveTextContent("Vou viajar nesse fim de semana")
    })

    it("shows only the date when the participant gave no reason", () => {
      const router = createTestRouter(withdrawn)
      render(<RouterProvider router={router} />)

      const alert = screen.getByRole("alert")
      expect(alert).toHaveTextContent(
        /Candidatura cancelada em 24 de outubro de 2026/,
      )
      expect(alert).not.toHaveTextContent("Motivo do cancelamento")
    })

    it("shows nothing once the participant applied again", () => {
      const router = createTestRouter({
        ...withdrawn,
        is_user_applied: true,
      })
      render(<RouterProvider router={router} />)

      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })
  })
})
