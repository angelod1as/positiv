import { screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { renderWithRouter } from "~/test/test-utils"
import { paymentsCopy } from "~/copy/payments"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { paymentSystemCopyPage } from "~/business/cms/system-copy-pages"
import { paymentSystemCopy } from "~/copy/system/payment"
import { studioCopy } from "~/test/studio-copy"
import PaymentThanksPage from "./payment-thanks-page"
import type { PaymentThanksData } from "~/business/payment/payment-page.server"

// The page reads one prop of the many a route component is handed, and a test
// that built the rest would be describing React Router, not this page.
const Page = PaymentThanksPage as unknown as (props: {
  loaderData: PaymentThanksData & {
    betaNotice: boolean
    viaToken?: boolean
    systemCopy: unknown
  }
}) => React.ReactNode

const fallback = { copy: fallbackSystemCopy(paymentSystemCopyPage), live: null }

const renderPage = (
  loaderData: PaymentThanksData & { viaToken?: boolean },
  betaNotice = false,
  systemCopy: unknown = fallback,
) =>
  renderWithRouter(
    <Page loaderData={{ ...loaderData, betaNotice, systemCopy }} />,
  )

describe("PaymentThanksPage", () => {
  it("shows the texts published in the Studio", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" }, false, {
      copy: studioCopy(paymentSystemCopyPage),
      live: null,
    })

    expect(
      screen.getByRole("heading", { level: 1, name: "Studio: thanksTitle" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Studio: thanksBody")).toBeInTheDocument()
  })

  it("says so when the payment has already landed", () => {
    renderPage({
      state: "paid",
      eventTitle: "Encontro de Maio",
      amount: 22199,
      paidAt: "2026-08-20T12:00:00Z",
    })

    expect(
      screen.getByText(paymentSystemCopy.thanksPaidTitle),
    ).toBeInTheDocument()
    expect(
      screen.getByText(paymentSystemCopy.thanksPaidBody),
    ).toBeInTheDocument()
  })

  it("points the signed-in participant back to the dashboard", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" })

    expect(
      screen.getByRole("link", { name: paymentsCopy.page.backToDashboard }),
    ).toBeInTheDocument()
  })

  // Asaas sends a signed-out payer here too, and the dashboard would only put
  // the login wall back in front of them.
  it("offers no dashboard link on a token link", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio", viaToken: true })

    expect(
      screen.queryByRole("link", { name: paymentsCopy.page.backToDashboard }),
    ).not.toBeInTheDocument()
  })

  it("says the confirmation is on its way while the payment is still in flight", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" })

    expect(screen.getByText(paymentSystemCopy.thanksTitle)).toBeInTheDocument()
    expect(screen.getByText(paymentSystemCopy.thanksBody)).toBeInTheDocument()
  })

  // An admin cancelling the charge, or the expiry cron reaching it, between the
  // Asaas redirect and this page loading. Promising a confirmation email that
  // will never arrive is worse than saying nothing.
  it("does not promise a confirmation for a link that has closed", () => {
    renderPage({ state: "closed", eventTitle: "Encontro de Maio" })

    expect(screen.getByText(paymentSystemCopy.closedTitle)).toBeInTheDocument()
    expect(screen.getByText(paymentSystemCopy.closedBody)).toBeInTheDocument()
    expect(
      screen.queryByText(paymentSystemCopy.thanksBody),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(paymentSystemCopy.thanksPaidTitle),
    ).not.toBeInTheDocument()
  })

  // Asaas sends the participant here the moment they finish on its side, which
  // is before the money is confirmed. Only the webhook may mark a row paid.
  it("offers no way to pay and claims nothing about the money", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" })

    expect(screen.queryByRole("radio")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: paymentsCopy.page.pay }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(paymentSystemCopy.thanksPaidTitle),
    ).not.toBeInTheDocument()
  })
  it("warns that online payments are new while they are on", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" }, true)

    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/5511945970336"),
    )
  })

  it("shows no beta notice while online payments are off", () => {
    renderPage({ state: "waiting", eventTitle: "Encontro de Maio" }, false)

    expect(
      screen.queryByRole("link", { name: "WhatsApp" }),
    ).not.toBeInTheDocument()
  })

  describe("analytics", () => {
    const umamiTrack = vi.fn()

    beforeEach(() => {
      umamiTrack.mockClear()
      window.umami = { track: umamiTrack }
    })

    afterEach(() => {
      delete window.umami
    })

    it("reports the thank-you reached while the payment is in flight", () => {
      renderPage({ state: "waiting", eventTitle: "Encontro de Maio" })

      expect(umamiTrack).toHaveBeenCalledWith(
        "payment_thanks_reached",
        undefined,
      )
    })

    it("reports the thank-you reached once the payment has landed", () => {
      renderPage({
        state: "paid",
        eventTitle: "Encontro de Maio",
        amount: 22199,
        paidAt: "2026-08-20T12:00:00Z",
      })

      expect(umamiTrack).toHaveBeenCalledWith(
        "payment_thanks_reached",
        undefined,
      )
    })

    it("reports nothing for a link that closed", () => {
      renderPage({ state: "closed", eventTitle: "Encontro de Maio" })

      expect(umamiTrack).not.toHaveBeenCalled()
    })
  })
})
