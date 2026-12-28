import { beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { act, render, screen } from "~/test/test-utils"
import { eventCardCopy } from "~/copy/events"
import { POSITIV_WHATSAPP } from "~/lib/constants/constants"
import { EventCardFooter } from "./event-card-footer"
import { dashboardSystemCopy } from "~/copy/system/dashboard"

const { mockSubmit, mockTrack, confirmDialog } = vi.hoisted(() => ({
  mockSubmit: vi.fn(),
  mockTrack: vi.fn(),
  confirmDialog: {} as {
    onConfirm?: (closeDialog: () => void) => Promise<void>
  },
}))

vi.mock("~/lib/hooks/use-analytics", () => ({
  useAnalytics: () => ({ track: mockTrack }),
}))

vi.mock("react-router", () => ({
  useFetcher: () => ({
    Form: ({ children }: { children: React.ReactNode }) => (
      <form>{children}</form>
    ),
    submit: mockSubmit,
    state: "idle",
    data: null,
  }),
}))

vi.mock("~/components/atoms/button/button", () => ({
  Button: ({
    children,
    to,
    linkProps,
    ...props
  }: {
    children: React.ReactNode
    to?: string
    linkProps?: Record<string, unknown>
  }) => (
    <a href={to} {...props} {...linkProps}>
      {children}
    </a>
  ),
}))

vi.mock("~/components/molecules/confirm-dialog/confirm-dialog", () => {
  const ConfirmDialog = ({
    children,
    onConfirm,
  }: {
    children: React.ReactNode
    onConfirm?: (closeDialog: () => void) => Promise<void>
  }) => {
    confirmDialog.onConfirm = onConfirm
    return <div>{children}</div>
  }
  ConfirmDialog.Trigger = ({ children }: { children: React.ReactNode }) => (
    <button>{children}</button>
  )
  return {
    default: ConfirmDialog,
  }
})

vi.mock("~/lib/hooks/use-smart-prefetch", () => ({
  useSmartPrefetch: () => "intent",
}))

describe("EventCardFooter", () => {
  describe("when isAdmin is true", () => {
    it("should only render view button for admin users", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          isAdmin={true}
        />,
      )

      const viewButton = screen.getByText(/Ver evento/i)

      expect(viewButton).toBeInTheDocument()
      expect(screen.queryByText(/Editar evento/i)).not.toBeInTheDocument()
    })

    it("should link to admin event view path", () => {
      render(
        <EventCardFooter
          eventId="test-event-123"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          isAdmin={true}
        />,
      )

      const viewButton = screen.getByText(/Ver evento/i)

      expect(viewButton).toHaveAttribute(
        "href",
        "/admin/eventos/test-event-123",
      )
    })
  })

  describe("when isAdmin is false or undefined (backward compatibility)", () => {
    it("should render user apply button when event is open and not applied", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      const applyButton = screen.getByText(/Me candidatar/i)
      expect(applyButton).toBeInTheDocument()
    })

    it("should render cancel button when user is applied", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={true}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      const cancelButton = screen.getByText(/Cancelar candidatura/i)
      expect(cancelButton).toBeInTheDocument()
    })

    it("should record the confirmed cancellation as submitted", async () => {
      mockTrack.mockClear()
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={true}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      await act(() => confirmDialog.onConfirm?.(() => {}))

      expect(mockTrack).toHaveBeenCalledWith("cancellation_submitted", {
        eventId: "test-event-id",
      })
    })

    it("should render cancel button when user is applied and registrations closed", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Closed"
          googleLink=""
          is_applied={true}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      const cancelButton = screen.getByText(/Cancelar candidatura/i)
      expect(cancelButton).toBeInTheDocument()
      expect(screen.queryByText(/Candidaturas encerradas/i)).not.toBeInTheDocument()
    })

    it("should render closed button when registrations closed and user is not applied", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Closed"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      const closedButton = screen.getByText(/Candidaturas encerradas/i)
      expect(closedButton).toBeInTheDocument()
    })

    it("offers the application to somebody holding an invite", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Closed"
          googleLink=""
          is_applied={false}
          is_invited={true}
          dataTestId="test-footer"
          isAdmin={false}
        />,
      )

      expect(screen.getByText(/Me candidatar/i)).toHaveAttribute(
        "href",
        "/dashboard/test-event-id",
      )
      expect(
        screen.queryByText(/Candidaturas encerradas/i),
      ).not.toBeInTheDocument()
    })

    it("should work without isAdmin prop (backward compatibility)", () => {
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
        />,
      )

      const applyButton = screen.getByText(/Me candidatar/i)
      expect(applyButton).toBeInTheDocument()
    })
  })

  describe("when the person applies as staff", () => {
    const renderClosed = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Closed"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          appliesAsStaff={true}
          {...props}
        />,
      )

    it("offers the application after registrations close", () => {
      renderClosed()

      expect(screen.getByText(/Me candidatar/i)).toHaveAttribute(
        "href",
        "/dashboard/test-event-id",
      )
      expect(
        screen.queryByText(/Candidaturas encerradas/i),
      ).not.toBeInTheDocument()
    })

    it("keeps the direct application after registrations close", () => {
      renderClosed({ directApply: true })

      expect(screen.getByText("Candidatura direta")).toBeInTheDocument()
    })
  })

  describe("when directApply is true", () => {
    const renderFooter = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          directApply={true}
          {...props}
        />,
      )

    it("should render the direct application alongside the ordinary one", () => {
      renderFooter()

      expect(screen.getByText(/Me candidatar/i)).toBeInTheDocument()
      expect(
        screen.getByText("Candidatura direta"),
      ).toBeInTheDocument()
    })

    it("should submit the direct application for the event", async () => {
      mockSubmit.mockClear()
      const user = userEvent.setup()

      renderFooter({ eventId: "event-123" })

      await user.click(screen.getByText("Candidatura direta"))

      expect(mockSubmit).toHaveBeenCalledWith(
        { fetchId: "handleAdminApply", eventId: "event-123" },
        { method: "POST" },
      )
    })

    it("should record the click that skipped the flow", async () => {
      mockTrack.mockClear()
      const user = userEvent.setup()

      renderFooter({ eventId: "event-123" })

      await user.click(screen.getByText("Candidatura direta"))

      expect(mockTrack).toHaveBeenCalledWith("direct_application_submitted", {
        eventId: "event-123",
      })
    })

    it("should not render it once the person has applied", () => {
      renderFooter({ is_applied: true })

      expect(
        screen.queryByText("Candidatura direta"),
      ).not.toBeInTheDocument()
    })

    it("should not render it once registrations are closed", () => {
      renderFooter({ event_status: "Registration Closed" })

      expect(
        screen.queryByText("Candidatura direta"),
      ).not.toBeInTheDocument()
    })

    it("should not render it for whoever did not ask for it", () => {
      renderFooter({ directApply: false })

      expect(screen.getByText(/Me candidatar/i)).toBeInTheDocument()
      expect(
        screen.queryByText("Candidatura direta"),
      ).not.toBeInTheDocument()
    })
  })

  describe("paying", () => {
    const renderApplied = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={true}
          dataTestId="test-footer"
          {...props}
        />,
      )

    it("offers to pay when a charge is open", () => {
      renderApplied({ active_payment_id: "pay-1" })

      expect(
        screen.getByRole("link", { name: eventCardCopy.payment.pay }),
      ).toHaveAttribute("href", "/pagamento/pay-1")
    })

    it("offers nothing to pay when no charge is open", () => {
      renderApplied()

      expect(
        screen.queryByRole("link", { name: eventCardCopy.payment.pay }),
      ).not.toBeInTheDocument()
    })

    // Somebody who has not applied owes nothing, whatever a stale prop says.
    it("offers nothing to pay before the person has applied", () => {
      renderApplied({ is_applied: false, active_payment_id: "pay-1" })

      expect(
        screen.queryByRole("link", { name: eventCardCopy.payment.pay }),
      ).not.toBeInTheDocument()
    })

    it("records the click on pay", async () => {
      const user = userEvent.setup()
      renderApplied({ active_payment_id: "pay-1" })

      const pay = screen.getByRole("link", { name: eventCardCopy.payment.pay })
      // jsdom cannot follow the link, and says so loudly.
      pay.addEventListener("click", (event) => event.preventDefault())
      await user.click(pay)

      expect(mockTrack).toHaveBeenCalledWith("event_action_clicked", {
        eventId: "test-event-id",
        action: "pay",
      })
    })
  })

  describe("cancelling once paid", () => {
    const { cancel, paidCancel } = eventCardCopy

    const renderPaid = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          eventTitle="Edição BDSM"
          event_status="Registration Open"
          googleLink=""
          is_applied={true}
          has_paid={true}
          dataTestId="test-footer"
          {...props}
        />,
      )

    it.each(["Registration Open", "Registration Closed"] as const)(
      "sends the participant to WhatsApp instead of cancelling (%s)",
      (event_status) => {
        renderPaid({ event_status })

        const whatsapp = screen.getByRole("link", { name: paidCancel.trigger })
        expect(whatsapp).toHaveAttribute(
          "href",
          `https://wa.me/${POSITIV_WHATSAPP}?text=${encodeURIComponent(
            paidCancel.whatsappMessage("Edição BDSM"),
          )}`,
        )
        expect(whatsapp).toHaveAttribute("target", "_blank")
        expect(screen.getByText(dashboardSystemCopy.paidCancelHint)).toBeInTheDocument()
        expect(
          screen.queryByRole("button", { name: cancel.trigger }),
        ).not.toBeInTheDocument()
      },
    )

    it("records the click on the WhatsApp cancellation", async () => {
      const user = userEvent.setup()
      renderPaid()

      const whatsapp = screen.getByRole("link", { name: paidCancel.trigger })
      // jsdom cannot follow the link, and says so loudly.
      whatsapp.addEventListener("click", (event) => event.preventDefault())
      await user.click(whatsapp)

      expect(mockTrack).toHaveBeenCalledWith("event_action_clicked", {
        eventId: "test-event-id",
        action: "paid_cancel_whatsapp",
      })
    })

    it("leaves the event out of the message when it has no title", () => {
      renderPaid({ eventTitle: null })

      expect(
        screen.getByRole("link", { name: paidCancel.trigger }),
      ).toHaveAttribute(
        "href",
        `https://wa.me/${POSITIV_WHATSAPP}?text=${encodeURIComponent(
          "Oi! Paguei minha inscrição em um evento e preciso cancelar.",
        )}`,
      )
    })

    it("keeps the cancel button for whoever has not paid", () => {
      renderPaid({ has_paid: false, active_payment_id: "pay-1" })

      expect(
        screen.getByRole("button", { name: cancel.trigger }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole("link", { name: paidCancel.trigger }),
      ).not.toBeInTheDocument()
    })
  })

  describe("adding to a calendar", () => {
    const googleLink = "https://calendar.google.com/calendar/render?action=TEMPLATE"
    const { calendar } = eventCardCopy

    const footer = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink={googleLink}
          is_applied={true}
          dataTestId="test-footer"
          {...props}
        />,
      )

    it("offers Google Calendar and the iCal file to a person who applied", async () => {
      const user = userEvent.setup()
      footer()

      await user.click(screen.getByText(calendar.trigger))

      expect(screen.getByText(calendar.google)).toHaveAttribute(
        "href",
        googleLink,
      )
      expect(screen.getByText(calendar.google)).toHaveAttribute(
        "target",
        "_blank",
      )
      expect(screen.getByText(calendar.ical)).toHaveAttribute(
        "href",
        "/dashboard/download-calendar/test-event-id",
      )
    })

    it("asks the person to check the hours against the site", async () => {
      const user = userEvent.setup()
      footer()

      await user.click(screen.getByText(calendar.trigger))

      expect(screen.getByText(calendar.checkHours)).toBeInTheDocument()
    })

    it("stays with a paid person, who can no longer cancel here", () => {
      footer({ has_paid: true })

      expect(screen.getByText(calendar.trigger)).toBeInTheDocument()
    })

    it("stays after registrations close", () => {
      footer({ event_status: "Registration Closed" })

      expect(screen.getByText(calendar.trigger)).toBeInTheDocument()
    })

    it("is not offered to a person who has not applied", () => {
      footer({ is_applied: false })

      expect(screen.queryByText(calendar.trigger)).not.toBeInTheDocument()
    })

    it("is not offered while the party has no start or end", () => {
      footer({ googleLink: undefined })

      expect(screen.queryByText(calendar.trigger)).not.toBeInTheDocument()
    })
  })

  describe("card state matrix", () => {
    const { apply, closed, scheduled, comingSoon, cancel, payment } =
      eventCardCopy

    it.each([
      ["Registration Open", false, false, null, [apply]],
      ["Registration Open", true, false, null, [cancel.trigger]],
      ["Registration Open", true, false, "pay-1", [payment.pay, cancel.trigger]],
      ["Registration Closed", false, false, null, [closed]],
      ["Registration Closed", false, true, null, [apply]],
      ["Registration Closed", true, false, null, [cancel.trigger]],
      ["Registration Closed", true, true, null, [cancel.trigger]],
      [
        "Registration Closed",
        true,
        false,
        "pay-1",
        [payment.pay, cancel.trigger],
      ],
      ["Scheduled", false, false, null, [scheduled]],
      ["Scheduled", true, false, null, [scheduled]],
      ["Draft", false, false, null, [comingSoon]],
    ] as const)(
      "%s, applied %s, invited %s, open charge %s: %j",
      (event_status, is_applied, is_invited, active_payment_id, expected) => {
        const { container } = render(
          <EventCardFooter
            eventId="test-event-id"
            event_status={event_status}
            googleLink=""
            is_applied={is_applied}
            is_invited={is_invited}
            active_payment_id={active_payment_id}
            dataTestId="test-footer"
          />,
        )

        // The mocked Button renders an anchor, with no href when disabled.
        const offered = Array.from(container.querySelectorAll("a, button")).map(
          (element) => element.textContent,
        )

        expect(offered.sort()).toEqual([...expected].sort())
      },
    )
  })

  describe("funnel analytics", () => {
    beforeEach(() => {
      mockTrack.mockClear()
    })

    const footer = (
      props: Partial<React.ComponentProps<typeof EventCardFooter>> = {},
    ) =>
      render(
        <EventCardFooter
          eventId="test-event-id"
          event_status="Registration Open"
          googleLink=""
          is_applied={false}
          dataTestId="test-footer"
          {...props}
        />,
      )

    it("records the view of an event the person can apply to", () => {
      footer()

      expect(mockTrack).toHaveBeenCalledWith("event_viewed", {
        eventId: "test-event-id",
      })
    })

    it("records the view of a closed event the person is invited to", () => {
      footer({ event_status: "Registration Closed", is_invited: true })

      expect(mockTrack).toHaveBeenCalledWith("event_viewed", {
        eventId: "test-event-id",
      })
    })

    it("records the click on the application", async () => {
      const user = userEvent.setup()
      footer()

      const apply = screen.getByText(/Me candidatar/i)
      // jsdom cannot follow the link, and says so loudly.
      apply.addEventListener("click", (event) => event.preventDefault())
      await user.click(apply)

      expect(mockTrack).toHaveBeenCalledWith("apply_clicked", {
        eventId: "test-event-id",
      })
    })

    it.each([
      ["already applied", { is_applied: true }],
      ["not open yet", { event_status: "Scheduled" as const }],
      ["closed", { event_status: "Registration Closed" as const }],
      ["seen by an admin", { isAdmin: true }],
    ])("records no view of an event %s", (_, props) => {
      footer(props)

      expect(mockTrack).not.toHaveBeenCalled()
    })
  })

  describe("which button stretches over the whole card", () => {
    const base = {
      eventId: "test-event-id",
      googleLink: "",
      dataTestId: undefined,
    }

    it("stretches the admin view link", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Open"
          is_applied={false}
          isAdmin
        />,
      )

      expect(screen.getByText(/Ver evento/i).className).toContain(
        "after:inset-0",
      )
      expect(screen.getByText(/Ver evento/i)).toHaveAttribute(
        "data-stretched-link",
      )
    })

    it("stretches the apply link when it is the only button", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Open"
          is_applied={false}
        />,
      )

      expect(screen.getByText(eventCardCopy.apply).className).toContain(
        "after:inset-0",
      )
    })

    it("stretches the apply link of an invited person on a closed event", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Closed"
          is_applied={false}
          is_invited
        />,
      )

      expect(screen.getByText(eventCardCopy.apply).className).toContain(
        "after:inset-0",
      )
    })

    it("stretches the apply link of staff on a closed event", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Closed"
          is_applied={false}
          appliesAsStaff
        />,
      )

      expect(screen.getByText(eventCardCopy.apply).className).toContain(
        "after:inset-0",
      )
    })

    it("does not stretch the apply link next to the direct apply button", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Open"
          is_applied={false}
          directApply
        />,
      )

      expect(screen.getByText(eventCardCopy.apply).className).not.toContain(
        "after:inset-0",
      )
    })

    it("does not stretch the pay link next to the cancel button", () => {
      render(
        <EventCardFooter
          {...base}
          event_status="Registration Open"
          is_applied
          active_payment_id="payment-1"
        />,
      )

      expect(
        screen.getByText(eventCardCopy.payment.pay).className,
      ).not.toContain("after:inset-0")
      expect(screen.getByText(eventCardCopy.payment.pay)).not.toHaveAttribute(
        "data-stretched-link",
      )
    })
  })
})
