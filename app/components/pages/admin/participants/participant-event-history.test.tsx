import type React from "react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "~/test/test-utils"
import type { ParticipantEventHistoryData } from "~types/database/entities.types"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import { ParticipantEventHistory } from "./participant-event-history"

const historyCopy = adminParticipantsCopy.eventHistory

const mockParticipantHistory: ParticipantEventHistoryData[] = [
  {
    id: "1",
    profile_id: "profile-1",
    event_id: "event-1",
    event_title: "Workshop de Introdução",
    event_emoji: "🌱",
    time_event_start: "2026-03-01T10:00:00",
    ticket_price: 10000,
    application_status: "finalised",
    attendance_status: "attended",
    admin_general_notes: "Participou ativamente",
    is_user_applied: true,
    application_date: "2024-02-15T10:00:00",
    created_at: "2024-02-15T10:00:00",
    bond: null,
    notes: null,
    paid_gross: 0,
    net: 0,
    refunded: 0,
    payment_status: null,
    active_payment_id: null,
    referrals: null,
    referred: "",
    companions: null,
    spot_type: "regular",
    cancellation_date: null,
    cancellation_reason: null,
    is_veteran: true,
    approved_to_attend: "approved",
    updated_at: "2024-02-15T10:00:00",
    was_selected_for_rotation: false,
    did_not_respond: false,
    rules_visited_at: null,
  },
  {
    id: "2",
    profile_id: "profile-1",
    event_id: "event-2",
    event_title: "Roda de Conversa",
    event_emoji: "💬",
    time_event_start: "2026-02-15T14:00:00",
    ticket_price: 8000,
    application_status: "finalised",
    attendance_status: "not-attended",
    admin_general_notes: "Faltou por motivo de saúde",
    is_user_applied: true,
    application_date: "2024-02-01T10:00:00",
    created_at: "2024-02-01T10:00:00",
    bond: null,
    notes: null,
    paid_gross: 0,
    net: 0,
    refunded: 0,
    payment_status: null,
    active_payment_id: null,
    referrals: null,
    referred: "",
    companions: null,
    spot_type: "regular",
    cancellation_date: null,
    cancellation_reason: null,
    is_veteran: true,
    approved_to_attend: "approved",
    updated_at: "2024-02-01T10:00:00",
    was_selected_for_rotation: false,
    did_not_respond: false,
    rules_visited_at: null,
  },
]

const renderWithRouter = (ui: React.ReactElement) => {
  const router = createMemoryRouter([
    {
      path: "/",
      element: ui,
    },
  ])
  return render(<RouterProvider router={router} />)
}

describe("ParticipantEventHistory", () => {
  it("should render the history section title as 'Histórico de candidaturas'", () => {
    renderWithRouter(<ParticipantEventHistory participantHistory={[]} />)

    expect(screen.getByText(historyCopy.title)).toBeInTheDocument()
  })

  it("should render an AG Grid table with event history", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByRole("grid")).toBeInTheDocument()
    })
  })

  it("should display event information in the table", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByText(/🌱/)).toBeInTheDocument()
      expect(screen.getByText(/💬/)).toBeInTheDocument()
    })
  })

  it("should display status information with Portuguese labels", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      const finalizadoElements = screen.getAllByText("Finalizado")
      expect(finalizadoElements).toHaveLength(2)
      const aprovadeElements = screen.getAllByText("Aprovade")
      expect(aprovadeElements).toHaveLength(2)
      expect(screen.getByText("Compareceu")).toBeInTheDocument()
      expect(screen.getByText("Não compareceu")).toBeInTheDocument()
    })
  })

  it("should display admin notes", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByText("Participou ativamente")).toBeInTheDocument()
      expect(screen.getByText("Faltou por motivo de saúde")).toBeInTheDocument()
    })
  })

  it("should show empty message when history is empty", async () => {
    renderWithRouter(<ParticipantEventHistory participantHistory={[]} />)

    await waitFor(
      () => {
        expect(
          screen.getByText(/Nenhuma candidatura anterior encontrada/i),
        ).toBeInTheDocument()
      },
      { timeout: 1000 },
    )
  })

  it("should have the correct column headers", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByText("Nome")).toBeInTheDocument()
      expect(screen.getByText("Status de Processo")).toBeInTheDocument()
      expect(screen.getByText("Status de Aprovação")).toBeInTheDocument()
      expect(screen.getByText("Status de Presença")).toBeInTheDocument()
      expect(
        screen.getByText("Notas gerais da administração para este evento"),
      ).toBeInTheDocument()
    })
  })

  it("leaves out the payment and surplus columns for a person who does not handle payments", async () => {
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={mockParticipantHistory}
        showPayments={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText("Status de Processo")).toBeInTheDocument()
    })
    expect(screen.queryByText(historyCopy.payment)).not.toBeInTheDocument()
    expect(screen.queryByText(historyCopy.surplus)).not.toBeInTheDocument()
  })

  it("should render event titles as clickable links", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      const firstEventLink = screen.getByRole("link", {
        name: /Workshop de Introdução/,
      })
      const secondEventLink = screen.getByRole("link", {
        name: /Roda de Conversa/,
      })

      expect(firstEventLink).toBeInTheDocument()
      expect(secondEventLink).toBeInTheDocument()

      expect(firstEventLink).toHaveAttribute(
        "href",
        "/admin/eventos/event-1/participantes/profile-1",
      )
      expect(secondEventLink).toHaveAttribute(
        "href",
        "/admin/eventos/event-2/participantes/profile-1",
      )
    })
  })

  it("should display payment amount with R$ prefix when participant has paid", async () => {
    const historyWithPayment: Array<
      ParticipantEventHistoryData
    > = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 15000,
        net: 15000,
        payment_status: "paid",
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithPayment}
        showPayments
      />,
    )

    await waitFor(() => {
      expect(screen.getByText("R$ 150,00")).toBeInTheDocument()
    })
  })

  it("should not display payment when value is 0", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByRole("grid")).toBeInTheDocument()
    })

    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument()
  })

  it("should display spot type with Portuguese labels", async () => {
    const historyWithSocialSpot: Array<
      ParticipantEventHistoryData
    > = [
      {
        ...mockParticipantHistory[0],
        spot_type: "social",
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory participantHistory={historyWithSocialSpot} />,
    )

    await waitFor(() => {
      expect(screen.getByText("Social")).toBeInTheDocument()
    })
  })

  it("should display 'Sim' when participant was selected for rotation", async () => {
    const historyWithRotation: Array<
      ParticipantEventHistoryData
    > = [
      {
        ...mockParticipantHistory[0],
        was_selected_for_rotation: true,
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory participantHistory={historyWithRotation} />,
    )

    await waitFor(() => {
      expect(screen.getByText("Sim")).toBeInTheDocument()
    })
  })

  it("should have the new column headers for spot type, payment, and rotation", async () => {
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={mockParticipantHistory}
        showPayments
      />,
    )

    await waitFor(() => {
      expect(screen.getByText("Tipo de vaga")).toBeInTheDocument()
      expect(screen.getByText("Pagamento")).toBeInTheDocument()
      expect(screen.getByText("Escolhide para rodízio?")).toBeInTheDocument()
    })
  })

  it("should have the Diferença column header", async () => {
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={mockParticipantHistory}
        showPayments
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(historyCopy.surplus)).toBeInTheDocument()
    })
  })

  it("should display positive surplus with green color", async () => {
    const historyWithSurplus: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 15000,
        net: 15000,
        ticket_price: 10000,
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithSurplus}
        showPayments
      />,
    )

    await waitFor(() => {
      const surplusElement = screen.getByText("+R$ 50,00")
      expect(surplusElement).toBeInTheDocument()
      expect(surplusElement).toHaveClass("text-green-600")
    })
  })

  it("shows a settled zero as an amount", async () => {
    const historyWithZero: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 0,
        net: 0,
        payment_status: "paid",
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithZero}
        showPayments
      />,
    )

    await waitFor(() => {
      expect(screen.getByText("R$ 0,00")).toBeInTheDocument()
    })
  })

  it("shows nothing for a charge that was never collected", async () => {
    const historyWithOpenCharge: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 0,
        net: 0,
        payment_status: "awaiting_payment",
        active_payment_id: "payment-1",
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory participantHistory={historyWithOpenCharge} />,
    )

    // an open R$ 200,00 charge has collected nothing; printing "R$ 0,00" would
    // read exactly like a staff spot that was settled at zero
    // wait for the row itself to paint before asserting on what is absent,
    // or the assertion passes on an empty grid and proves nothing
    await waitFor(() => {
      expect(screen.getByText(/Workshop de Introdução/)).toBeInTheDocument()
    })
    expect(screen.queryByText("R$ 0,00")).not.toBeInTheDocument()
  })

  it("shows no surplus for a participation that was refunded", async () => {
    const historyWithRefund: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 22000,
        net: 0,
        refunded: 22000,
        payment_status: "refunded",
        ticket_price: 20000,
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithRefund}
        showPayments
      />,
    )

    // The money went back, so the column reports nothing held — the same
    // arithmetic the participants grid and the modal use.
    await waitFor(() => {
      expect(screen.getByText("R$ 0,00")).toBeInTheDocument()
    })
    expect(screen.queryByText("R$ 220,00")).not.toBeInTheDocument()
    expect(screen.queryByText("-R$ 200,00")).not.toBeInTheDocument()
  })

  it("should display negative surplus with red color", async () => {
    const historyWithNegativeSurplus: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 8000,
        net: 8000,
        ticket_price: 10000,
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithNegativeSurplus}
        showPayments
      />,
    )

    await waitFor(() => {
      const surplusElement = screen.getByText("-R$ 20,00")
      expect(surplusElement).toBeInTheDocument()
      expect(surplusElement).toHaveClass("text-red-600")
    })
  })

  it("should display zero surplus when payment equals ticket price", async () => {
    const historyWithZeroSurplus: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        paid_gross: 10000,
        net: 10000,
        ticket_price: 10000,
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory
        participantHistory={historyWithZeroSurplus}
        showPayments
      />,
    )

    await waitFor(() => {
      expect(screen.getByText("+R$ 0,00")).toBeInTheDocument()
    })
  })

  it("should not display surplus when payment is 0", async () => {
    renderWithRouter(
      <ParticipantEventHistory participantHistory={mockParticipantHistory} />,
    )

    await waitFor(() => {
      expect(screen.getByRole("grid")).toBeInTheDocument()
    })

    expect(screen.queryByText(/\+R\$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/-R\$/)).not.toBeInTheDocument()
  })

  it("shows no amount or surplus for an event from before the platform launch", async () => {
    const history: ParticipantEventHistoryData[] = [
      {
        ...mockParticipantHistory[0],
        time_event_start: "2025-05-17T22:00:00-03:00",
        ticket_price: 10000,
        paid_gross: 15000,
        net: 15000,
        payment_status: "paid",
      },
      {
        ...mockParticipantHistory[1],
        ticket_price: 10000,
        paid_gross: 13000,
        net: 13000,
        payment_status: "paid",
      },
    ]
    renderWithRouter(
      <ParticipantEventHistory participantHistory={history} showPayments />,
    )

    // the row after the launch paints its amount, so the absence below is the
    // cutoff at work and not a grid that never rendered
    await waitFor(() => {
      expect(screen.getByText("R$ 130,00")).toBeInTheDocument()
    })
    expect(screen.getByText("+R$ 30,00")).toBeInTheDocument()
    expect(screen.queryByText("R$ 150,00")).not.toBeInTheDocument()
    expect(screen.queryByText("+R$ 50,00")).not.toBeInTheDocument()
  })

  it("says from when the amounts count", () => {
    renderWithRouter(<ParticipantEventHistory participantHistory={[]} />)

    expect(screen.getByText(historyCopy.cutoffNotice)).toBeInTheDocument()
  })
})
