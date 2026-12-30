import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { render, screen, waitFor } from "~/test/test-utils"
import { adminTablesCopy } from "~/copy/admin/tables"
import { paymentsCopy } from "~/copy/payments"
import { AdminViewEventParticipantsTable } from "./view-event-participants-table"

const tableCopy = adminTablesCopy.eventParticipants

vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router")
  return {
    ...actual,
    useFetcher: () => ({
      submit: vi.fn(),
      state: "idle",
      data: null,
    }),
  }
})

const mockSessionStorage = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value
    }),
    removeItem: vi.fn((key: string) => {
      const { [key]: _, ...rest } = store
      store = rest
    }),
    clear: vi.fn(() => {
      store = {}
    }),
    get store() {
      return store
    },
  }
})()

Object.defineProperty(window, "sessionStorage", {
  value: mockSessionStorage,
})

const createMockParticipant = (
  overrides: Partial<ProfileWithExtraData> = {},
): ProfileWithExtraData =>
  ({
    profile_id: "profile-1",
    id: "ep-1",
    social_name: "Bia",
    full_name: "Beatriz Silva",
    is_veteran: true,
    attended_events_count: 3,
    last_attended_events_count: 2,
    last_attended_event_id: "event-prev",
    last_attended_event_title: "Retiro de Verão",
    last_attended_event_date: "2024-06-15T10:00:00Z",
    flag: null,
    flag_notes: null,
    pronouns: ["ela/dela"],
    gender: ["mulher_cis"],
    orientation: ["bi"],
    phone: "11999999999",
    application_status: "payment_data_sent",
    attendance_status: "pending",
    approved_to_attend: "approved",
    spot_type: "regular",
    companions: null,
    notes: null,
    admin_general_notes: null,
    was_admin_skipped_last_event: false,
    ...overrides,
  }) as unknown as ProfileWithExtraData

const mockParticipants = [createMockParticipant()]

const mockParticipantsMultiple = [
  createMockParticipant({
    id: "ep-1",
    profile_id: "profile-1",
    social_name: "Bia",
    full_name: "Beatriz Silva",
    is_veteran: true,
    application_status: "sent_payment_data",
    approved_to_attend: "approved",
  }),
  createMockParticipant({
    id: "ep-2",
    profile_id: "profile-2",
    social_name: "Carlos",
    full_name: "Carlos Santos",
    is_veteran: false,
    application_status: "pending",
    approved_to_attend: "pending",
  }),
  createMockParticipant({
    id: "ep-3",
    profile_id: "profile-3",
    social_name: "Diana",
    full_name: "Diana Costa",
    is_veteran: true,
    application_status: "finalised",
    approved_to_attend: "approved",
  }),
]

function renderWithRouter(
  participants: ProfileWithExtraData[] = mockParticipants,
  onManagePayment?: (eventParticipantId: string) => void,
  showPayments = true,
) {
  return render(
    <MemoryRouter>
      <AdminViewEventParticipantsTable
        participants={participants}
        eventId="event-123"
        showPayments={showPayments}
        onManagePayment={onManagePayment}
      />
    </MemoryRouter>,
  )
}

describe("AdminViewEventParticipantsTable", () => {
  beforeEach(() => {
    mockSessionStorage.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    mockSessionStorage.clear()
  })

  describe("on a phone", () => {
    const originalMatchMedia = window.matchMedia

    beforeEach(() => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    })

    afterEach(() => {
      window.matchMedia = originalMatchMedia
    })

    it("shows the applications as cards instead of the grid", () => {
      renderWithRouter()

      expect(screen.queryByRole("grid")).not.toBeInTheDocument()
      expect(screen.getByRole("link", { name: /Bia/ })).toHaveAttribute(
        "href",
        "/admin/eventos/event-123/participantes/profile-1",
      )
    })

    it("keeps the applications counts above the cards", () => {
      renderWithRouter()

      expect(screen.getByText(/candidatura/)).toBeInTheDocument()
    })
  })

  describe("rendering", () => {
    it("renders the AG Grid table", () => {
      renderWithRouter()

      expect(screen.getByRole("grid")).toBeInTheDocument()
    })

    it("renders the header with title", () => {
      renderWithRouter()

      expect(screen.getByText("Candidaturas")).toBeInTheDocument()
    })

    it("renders participant count statistics", () => {
      renderWithRouter()

      expect(screen.getByText(/candidatura/)).toBeInTheDocument()
    })

    it("renders participant data in the table", async () => {
      renderWithRouter()

      await waitFor(() => {
        expect(screen.getByText("Bia")).toBeInTheDocument()
      })
    })

    it("renders empty message when no participants", async () => {
      renderWithRouter([])

      await waitFor(() => {
        expect(
          screen.getByText("Nenhum participante encontrado"),
        ).toBeInTheDocument()
      })
    })
  })

  describe("column configuration", () => {
    it("renders social_name column pinned left", () => {
      const { container } = renderWithRouter()

      const pinnedLeftCols = container.querySelector(
        ".ag-pinned-left-cols-container",
      )
      expect(pinnedLeftCols).toBeInTheDocument()
    })

    it("renders actions column pinned right", () => {
      const { container } = renderWithRouter()

      const pinnedRightCols = container.querySelector(
        ".ag-pinned-right-cols-container",
      )
      expect(pinnedRightCols).toBeInTheDocument()
    })

    it("renders expected column headers", async () => {
      renderWithRouter()

      await waitFor(() => {
        expect(screen.getByText("Nome")).toBeInTheDocument()
      })

      expect(screen.getByText("Vet ou Nov?")).toBeInTheDocument()
      expect(screen.getByText("Total de eventos")).toBeInTheDocument()
    })
  })

  describe("did not respond (WEB-178)", () => {
    it("shows a did-not-respond column", async () => {
      renderWithRouter()

      await waitFor(() => {
        expect(
          screen.getByText(tableCopy.columns.didNotRespond),
        ).toBeInTheDocument()
      })
    })

    it("counts who did not respond in the header", () => {
      renderWithRouter([
        createMockParticipant({ id: "ep-1", did_not_respond: true }),
        createMockParticipant({ id: "ep-2", did_not_respond: false }),
      ])

      expect(screen.getByText(/não responderam/)).toHaveTextContent(
        "1 não responderam",
      )
    })
  })

  describe("rules visited (WEB-179)", () => {
    it("shows a column with when each person saw the rules", async () => {
      renderWithRouter([
        createMockParticipant({
          id: "ep-1",
          rules_visited_at: "2026-12-30T15:30:00.000Z",
        }),
      ])

      await waitFor(() => {
        expect(
          screen.getByText(tableCopy.columns.rulesVisitedAt),
        ).toBeInTheDocument()
      })
      expect(await screen.findByText("30/12/26, às 12h30")).toBeInTheDocument()
    })

    it("counts who saw the rules in the header", () => {
      renderWithRouter([
        createMockParticipant({
          id: "ep-1",
          rules_visited_at: "2026-12-30T15:30:00.000Z",
        }),
        createMockParticipant({ id: "ep-2", rules_visited_at: null }),
      ])

      expect(screen.getByText(/viram as regras/)).toHaveTextContent(
        "1 viram as regras",
      )
    })
  })

  describe("quick filter (search)", () => {
    it("renders search input", () => {
      renderWithRouter()

      expect(screen.getByPlaceholderText("Buscar...")).toBeInTheDocument()
    })

    it("filters participants when searching", async () => {
      const user = userEvent.setup()
      renderWithRouter(mockParticipantsMultiple)

      await waitFor(() => {
        expect(screen.getByText("Bia")).toBeInTheDocument()
      })

      const searchInput = screen.getByPlaceholderText("Buscar...")
      await user.type(searchInput, "Carlos")

      await waitFor(() => {
        expect(screen.getByText("Carlos")).toBeInTheDocument()
      })
    })
  })

  describe("participant statistics", () => {
    it("displays total participant count", () => {
      renderWithRouter(mockParticipantsMultiple)

      // Should show "3 candidaturas" in the header statistics
      expect(screen.getByText("3")).toBeInTheDocument()
      expect(screen.getByText(/candidaturas$/)).toBeInTheDocument()
    })

    it("says candidatura for a single application", () => {
      renderWithRouter(mockParticipants)

      expect(screen.getByText(/candidatura$/)).toBeInTheDocument()
    })

    it("displays veteran and rookie labels in statistics", () => {
      renderWithRouter(mockParticipantsMultiple)

      // The header shows "Geral: X N Y V" - we check for the statistics section
      expect(screen.getByText("Geral:")).toBeInTheDocument()
      expect(screen.getByText("Aceites no processo:")).toBeInTheDocument()
    })
  })

  describe("session storage integration", () => {
    it("persists filter state to session storage", async () => {
      renderWithRouter()

      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByRole("grid")).toBeInTheDocument()
      })

      // The component should set filter states in sessionStorage on mount
      expect(mockSessionStorage.setItem).toHaveBeenCalled()
    })
  })

  describe("filters remembered per event", () => {
    afterEach(() => localStorage.clear())

    it("comes back with this event's filters and search", async () => {
      localStorage.setItem(
        "ag-grid-filters-participants-table-event-123",
        JSON.stringify({
          filterModel: { application_status: ["pending"] },
          search: "Carlos",
        }),
      )

      renderWithRouter(mockParticipantsMultiple)

      await waitFor(() => {
        expect(screen.getByText("Carlos")).toBeInTheDocument()
      })
      await waitFor(() => {
        expect(screen.queryByText("Diana")).not.toBeInTheDocument()
      })
      expect(screen.getByRole("textbox", { name: /buscar/i })).toHaveValue(
        "Carlos",
      )
    })

    it("switches to the next event's filters without a remount", async () => {
      localStorage.setItem(
        "ag-grid-filters-participants-table-event-456",
        JSON.stringify({ filterModel: null, search: "Diana" }),
      )
      const { rerender } = renderWithRouter(mockParticipantsMultiple)
      await waitFor(() => {
        expect(screen.getByText("Carlos")).toBeInTheDocument()
      })

      rerender(
        <MemoryRouter>
          <AdminViewEventParticipantsTable
            participants={mockParticipantsMultiple}
            eventId="event-456"
            showPayments
          />
        </MemoryRouter>,
      )

      await waitFor(() => {
        expect(screen.getByRole("textbox", { name: /buscar/i })).toHaveValue(
          "Diana",
        )
      })
    })

    it("does not bring another event's filters", async () => {
      localStorage.setItem(
        "ag-grid-filters-participants-table-other-event",
        JSON.stringify({ filterModel: null, search: "Carlos" }),
      )

      renderWithRouter(mockParticipantsMultiple)

      await waitFor(() => {
        expect(screen.getByText("Diana")).toBeInTheDocument()
      })
      expect(screen.getByRole("textbox", { name: /buscar/i })).toHaveValue("")
    })
  })

  describe("pagination", () => {
    it("renders with pagination enabled", async () => {
      const { container } = renderWithRouter()

      await waitFor(() => {
        expect(screen.getByText("Bia")).toBeInTheDocument()
      })

      const paginationPanel = container.querySelector(".ag-paging-panel")
      expect(paginationPanel).toBeInTheDocument()
    })
  })


  describe("payment column", () => {
    it("shows the payment status and the amount, read-only", async () => {
      renderWithRouter([
        createMockParticipant({
          payment_status: "paid",
          paid_gross: 22000,
          net: 22000,
        }),
      ])

      await waitFor(() => {
        expect(screen.getByText("Pago")).toBeInTheDocument()
      })
      expect(screen.getByText("R$ 220,00")).toBeInTheDocument()
      expect(
        screen.queryByRole("checkbox", { name: /pago/i }),
      ).not.toBeInTheDocument()
    })

    it("takes a refund out of the amount it reports", async () => {
      renderWithRouter([
        createMockParticipant({
          payment_status: "partially_refunded",
          paid_gross: 10000,
          refunded: 5000,
          net: 4000,
        }),
      ])

      // What the participant paid and Positiv kept: the fees stay in, because
      // the participant paid them, and the refund comes out, because it went
      // back.
      await waitFor(() => {
        expect(screen.getByText("R$ 50,00")).toBeInTheDocument()
      })
      expect(screen.queryByText("R$ 100,00")).not.toBeInTheDocument()
    })

    it("shows a dash for a participant with no payment", async () => {
      renderWithRouter([
        createMockParticipant({
          payment_status: null,
          paid_gross: 0,
          net: 0,
        }),
      ])

      await waitFor(() => {
        expect(screen.getAllByText("—").length).toBeGreaterThan(0)
      })
    })

    it("shows a settled zero as an amount, not as a dash", async () => {
      renderWithRouter([
        createMockParticipant({
          payment_status: "paid",
          paid_gross: 0,
          net: 0,
        }),
      ])

      // a staff or social spot owed nothing and is settled: "Pago, R$ 0,00",
      // which is a different fact from having no payment at all
      await waitFor(() => {
        expect(screen.getByText("R$ 0,00")).toBeInTheDocument()
      })
      expect(screen.queryByText("—")).not.toBeInTheDocument()
    })

    it("shows a dash for a charge that was never collected", async () => {
      renderWithRouter([
        createMockParticipant({
          payment_status: "awaiting_payment",
          paid_gross: 0,
          net: 0,
        }),
      ])

      await waitFor(() => {
        expect(screen.getByText("Aguardando pagamento")).toBeInTheDocument()
      })
      expect(screen.queryByText("R$ 0,00")).not.toBeInTheDocument()
    })

    it("offers a button that opens payment management for the row", async () => {
      const onManagePayment = vi.fn()
      renderWithRouter(
        [createMockParticipant({ payment_status: "paid", paid_gross: 22000 })],
        onManagePayment,
      )

      const button = await screen.findByRole("button", {
        name: tableCopy.columns.managePayment,
      })
      await userEvent.click(button)

      expect(onManagePayment).toHaveBeenCalledWith("ep-1")
    })

    it("leaves out the payment columns for a person who does not handle payments", async () => {
      renderWithRouter(
        [createMockParticipant({ payment_status: "paid", paid_gross: 22000 })],
        vi.fn(),
        false,
      )

      await screen.findByText(tableCopy.columns.socialName)
      expect(
        screen.queryByText(tableCopy.columns.paymentStatus),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText(tableCopy.columns.paidGross),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: tableCopy.columns.managePayment }),
      ).not.toBeInTheDocument()
    })
  })

  describe("bulk payment send", () => {
    const renderBulk = (
      bulkPaymentOffer?: { disabledReason: string | null },
    ) => {
      const view = render(
        <MemoryRouter>
          <AdminViewEventParticipantsTable
            participants={mockParticipants}
            eventId="event-123"
            showPayments
            bulkPaymentOffer={bulkPaymentOffer}
          />
        </MemoryRouter>,
      )
      return view
    }

    const rowCheckboxes = (container: HTMLElement) =>
      container.querySelectorAll<HTMLInputElement>(
        ".ag-row .ag-selection-checkbox input",
      )

    it("offers no row checkboxes when the bulk send is not on offer", async () => {
      const { container } = renderBulk()

      await screen.findByText("Bia")
      expect(rowCheckboxes(container)).toHaveLength(0)
    })

    it("puts the tick ahead of the pinned name", async () => {
      const { container } = renderBulk({ disabledReason: null })

      await screen.findByText("Bia")
      await waitFor(() =>
        expect(
          container.querySelector(
            ".ag-pinned-left-cols-container .ag-selection-checkbox",
          ),
        ).toBeInTheDocument(),
      )
    })

    it("lets rows be ticked and offers the send for them", async () => {
      const { container } = renderBulk({ disabledReason: null })

      await screen.findByText("Bia")
      expect(
        screen.queryByRole("button", { name: paymentsCopy.bulk.button(1) }),
      ).not.toBeInTheDocument()

      await waitFor(() =>
        expect(rowCheckboxes(container).length).toBeGreaterThan(0),
      )
      await userEvent.click(rowCheckboxes(container)[0])

      expect(
        await screen.findByRole("button", { name: paymentsCopy.bulk.button(1) }),
      ).toBeEnabled()
    })
  })

  describe("toolbar", () => {
    it("renders toolbar with maximize button", async () => {
      renderWithRouter()

      await waitFor(() => {
        expect(screen.getByRole("grid")).toBeInTheDocument()
      })

      // The table has showToolbar=true, so it should render toolbar elements
      const testId = screen.getByTestId("ag-data-table-participants-table")
      expect(testId).toBeInTheDocument()
    })
  })
})
