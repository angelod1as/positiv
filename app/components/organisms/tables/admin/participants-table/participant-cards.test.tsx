import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { adminTablesCopy } from "~/copy/admin/tables"
import { render, screen, within } from "~/test/test-utils"
import { ParticipantCards } from "./participant-cards"

const cardsCopy = adminTablesCopy.eventParticipants.cards

const participant = (
  overrides: Partial<ProfileWithExtraData> = {},
): ProfileWithExtraData =>
  ({
    id: "ep-1",
    profile_id: "profile-1",
    social_name: "Bia",
    full_name: "Beatriz Silva",
    is_veteran: true,
    attended_events_count: 3,
    application_status: "talking",
    payment_status: null,
    ...overrides,
  }) as unknown as ProfileWithExtraData

const renderCards = (
  participants: ProfileWithExtraData[],
  showPayments = true,
) =>
  render(
    <MemoryRouter>
      <ParticipantCards
        participants={participants}
        eventId="event-1"
        showPayments={showPayments}
      />
    </MemoryRouter>,
  )

describe("ParticipantCards", () => {
  it("links each card to the person inside the event", () => {
    renderCards([participant()])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(card).toHaveAttribute(
      "href",
      "/admin/eventos/event-1/participantes/profile-1",
    )
  })

  it("shows veteran, application status, payment and event count", () => {
    renderCards([participant({ payment_status: "paid" })])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(within(card).getByText("Veterane")).toBeInTheDocument()
    expect(within(card).getByText(/Conversando/)).toBeInTheDocument()
    expect(within(card).getByText(/Pago/)).toBeInTheDocument()
    expect(within(card).getByText(/3 eventos/)).toBeInTheDocument()
  })

  it("says when the person did not respond", () => {
    renderCards([participant({ did_not_respond: true })])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(within(card).getByText(/Não respondeu/)).toBeInTheDocument()
  })

  it("says nothing about responding when the person did respond", () => {
    renderCards([participant({ did_not_respond: false })])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(within(card).queryByText(/Não respondeu/)).not.toBeInTheDocument()
  })

  it("says when the person saw the rules (WEB-179)", () => {
    renderCards([
      participant({ rules_visited_at: "2026-12-30T15:30:00.000Z" }),
    ])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(
      within(card).getByText(/Viu as regras 30\/12\/26, às 12h30/),
    ).toBeInTheDocument()
  })

  it("says nothing about the rules when the person has not seen them", () => {
    renderCards([participant({ rules_visited_at: null })])

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(within(card).queryByText(/Viu as regras/)).not.toBeInTheDocument()
  })

  it("leaves payment out for who cannot see payments", () => {
    renderCards([participant({ payment_status: "paid" })], false)

    const card = screen.getByRole("link", { name: /Bia/ })
    expect(within(card).queryByText(/Pago/)).not.toBeInTheDocument()
  })

  it("falls back to the first name when there is no social name", () => {
    renderCards([participant({ social_name: null, is_veteran: false })])

    const card = screen.getByRole("link", { name: /Beatriz/ })
    expect(within(card).getByText("Novate")).toBeInTheDocument()
  })

  it("leaves out an application with no person to open", () => {
    renderCards([participant({ profile_id: null })])

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("orders by events attended, most first", () => {
    renderCards([
      participant({
        id: "ep-1",
        profile_id: "p-1",
        social_name: "Ana",
        attended_events_count: 1,
      }),
      participant({
        id: "ep-2",
        profile_id: "p-2",
        social_name: "Rui",
        attended_events_count: 9,
      }),
    ])

    const names = screen.getAllByRole("link").map((link) => link.textContent)
    expect(names[0]).toMatch(/Rui/)
    expect(names[1]).toMatch(/Ana/)
  })

  it("breaks a tie in events attended by name", () => {
    renderCards([
      participant({ id: "ep-1", profile_id: "p-1", social_name: "Rui" }),
      participant({ id: "ep-2", profile_id: "p-2", social_name: "Ana" }),
    ])

    const names = screen.getAllByRole("link").map((link) => link.textContent)
    expect(names[0]).toMatch(/Ana/)
    expect(names[1]).toMatch(/Rui/)
  })

  it("filters by name as the admin types", async () => {
    const user = userEvent.setup()
    renderCards([
      participant({ id: "ep-1", profile_id: "p-1", social_name: "Ana" }),
      participant({
        id: "ep-2",
        profile_id: "p-2",
        social_name: "Rui",
        full_name: "Rui Souza",
      }),
    ])

    await user.type(
      screen.getByRole("textbox", { name: cardsCopy.searchAriaLabel }),
      "souza",
    )

    expect(screen.queryByRole("link", { name: /Ana/ })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Rui/ })).toBeInTheDocument()
  })

  it("says so when nothing matches", async () => {
    const user = userEvent.setup()
    renderCards([participant()])

    await user.type(
      screen.getByRole("textbox", { name: cardsCopy.searchAriaLabel }),
      "zzz",
    )

    expect(
      screen.getByText(adminTablesCopy.eventParticipants.emptyMessage),
    ).toBeInTheDocument()
  })
})
