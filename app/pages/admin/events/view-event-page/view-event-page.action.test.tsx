import { beforeEach, describe, expect, it, vi } from "vitest"
import { PERMISSIONS } from "~/business/auth/permissions"
import { getAdminContext } from "~/business/auth/admin-context.server"
import {
  cancelManualPayment,
  editManualPayment,
  registerManualPayment,
} from "~/business/payment/manual-payment.server"
import { cancelPayment } from "~/business/payment/payment-cancel.server"
import { syncPaymentFromProvider } from "~/business/payment/payment-sync.server"
import {
  createPaymentOffer,
  resendPaymentOffer,
} from "~/business/payment/payment-offer.server"
import { markManualRefunded } from "~/business/payment/payment-refund.server"
import { sendBulkPaymentOffers } from "~/business/payment/bulk-payment-offer.server"
import { action } from "./view-event-page"

vi.mock("~/business/auth/admin-context.server", () => ({
  getAdminContext: vi.fn(),
}))
vi.mock("~/business/application/event-participants.server", () => ({
  getProfilesWithExtraDataById: vi.fn(),
  getRejectedEventParticipants: vi.fn(),
}))
vi.mock("~/business/event/event.server", () => ({
  getAdminEventById: vi.fn(),
  getEventDemographicsById: vi.fn(),
}))

vi.mock("~/business/newsletter/event-listmonk-sync.server", () => ({
  listmonkSyncFiltersSchema: { safeParse: vi.fn() },
  updateEventListmonkList: vi.fn(),
}))

vi.mock("~/business/payment/manual-payment.server", () => ({
  cancelManualPayment: vi.fn(),
  editManualPayment: vi.fn(),
  registerManualPayment: vi.fn(),
}))

vi.mock("~/business/payment/payment-refund.server", () => ({
  markManualRefunded: vi.fn(),
}))

vi.mock("~/business/payment/payment-cancel.server", () => ({
  cancelPayment: vi.fn(),
}))

vi.mock("~/business/payment/payment-sync.server", () => ({
  syncPaymentFromProvider: vi.fn(),
}))

vi.mock("~/business/payment/payment-offer.server", () => ({
  createPaymentOffer: vi.fn(),
  resendPaymentOffer: vi.fn(),
}))

vi.mock("~/business/payment/bulk-payment-offer.server", () => ({
  sendBulkPaymentOffers: vi.fn(),
}))

const params = { id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" }

const runAction = (fields: Record<string, string>) =>
  action({
    request: new Request("http://localhost/admin/eventos/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
    params,
  } as Parameters<typeof action>[0])

const INTENTS = [
  {
    intent: "payment-manual",
    fields: {
      eventParticipantId: "participant-1",
      amount: "150",
      method: "pix",
      paidAt: "2026-08-20",
    },
    mutation: registerManualPayment,
  },
  {
    intent: "payment-manual-edit",
    fields: {
      paymentId: "payment-1",
      amount: "220,00",
      method: "pix",
      paidAt: "2026-09-10",
    },
    mutation: editManualPayment,
  },
  {
    intent: "payment-manual-cancel",
    fields: { paymentId: "payment-1" },
    mutation: cancelManualPayment,
  },
  {
    intent: "payment-manual-refund",
    fields: { paymentId: "payment-1", amount: "50" },
    mutation: markManualRefunded,
  },
  {
    intent: "payment-cancel",
    fields: { paymentId: "payment-1" },
    mutation: cancelPayment,
  },
  {
    intent: "payment-offer",
    fields: { eventParticipantId: "participant-1", baseAmount: "220" },
    mutation: createPaymentOffer,
  },
  {
    intent: "payment-resend",
    fields: { paymentId: "payment-1" },
    mutation: resendPaymentOffer,
  },
  {
    intent: "payment-sync",
    fields: { paymentId: "payment-1" },
    mutation: syncPaymentFromProvider,
  },
] as const

describe("AdminViewEventPage action", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: {
        id: "admin-1",
        permissions: [PERMISSIONS.ADMIN_PANEL, PERMISSIONS.PAYMENTS_MANAGE],
      },
    } as Awaited<ReturnType<typeof getAdminContext>>)
    vi.mocked(registerManualPayment).mockResolvedValue({
      success: true,
    } as never)
    vi.mocked(editManualPayment).mockResolvedValue({ success: true } as never)
    vi.mocked(cancelManualPayment).mockResolvedValue({ success: true } as never)
    vi.mocked(markManualRefunded).mockResolvedValue({ success: true } as never)
    vi.mocked(cancelPayment).mockResolvedValue({ success: true } as never)
    vi.mocked(syncPaymentFromProvider).mockResolvedValue({ success: true } as never)
    vi.mocked(createPaymentOffer).mockResolvedValue({
      success: true,
    } as never)
    vi.mocked(resendPaymentOffer).mockResolvedValue({
      success: true,
    } as never)
  })

  describe.each(INTENTS)("$intent", ({ intent, fields, mutation }) => {
    it("should refuse to run for a non-admin", async () => {
      vi.mocked(getAdminContext).mockRejectedValue(
        new Response(null, { status: 302 }),
      )

      await expect(runAction({ intent, ...fields })).rejects.toBeInstanceOf(
        Response,
      )

      expect(mutation).not.toHaveBeenCalled()
    })

    it("should run for an admin and name the intent in the answer", async () => {
      const result = await runAction({ intent, ...fields })

      expect(mutation).toHaveBeenCalledTimes(1)
      expect(result).toMatchObject({ success: true, intent })
    })
  })

  describe.each(INTENTS.filter(({ intent }) => intent.startsWith("payment-")))(
    "$intent",
    ({ intent, fields, mutation }) => {
      it("should refuse someone in the admin area without payments.manage", async () => {
        vi.mocked(getAdminContext).mockResolvedValue({
          currentProfile: {
            id: "interviewer-1",
            permissions: [PERMISSIONS.ADMIN_PANEL],
          },
        } as unknown as Awaited<ReturnType<typeof getAdminContext>>)

        const result = await runAction({ intent, ...fields })

        expect(mutation).not.toHaveBeenCalled()
        expect(result).toMatchObject({ success: false, intent })
      })
    },
  )

  it("should record who registered a manual payment", async () => {
    await runAction({
      intent: "payment-manual",
      eventParticipantId: "participant-1",
      amount: "150",
      method: "pix",
      paidAt: "2026-08-20",
    })

    expect(registerManualPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: "150", createdBy: "admin-1" }),
    )
  })

  // The one thing the modal reads to tell an admin the charge exists but the
  // participant was not told. Mocked away everywhere else, so without this the
  // mapping could be wrong and the whole warning silently dead.
  it("carries emailSent back from the offer", async () => {
    vi.mocked(createPaymentOffer).mockResolvedValue({
      success: true,
      data: { created: true, paymentId: "pay-1", emailSent: false },
    } as never)

    const result = await runAction({
      intent: "payment-offer",
      eventParticipantId: "participant-1",
      baseAmount: "220",
    })

    expect(result).toMatchObject({ success: true, emailSent: false })
  })

  it("says nothing about email for an intent that sends none", async () => {
    const result = await runAction({
      intent: "payment-cancel",
      paymentId: "payment-1",
    })

    expect(result).toMatchObject({ success: true })
    expect((result as { emailSent?: boolean }).emailSent).toBeUndefined()
  })

})

describe("AdminViewEventPage action - payment-offer-bulk", () => {
  const runBulk = (ids: string[]) =>
    action({
      request: new Request(
        "http://localhost/admin/eventos/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams([
            ["intent", "payment-offer-bulk"],
            ...ids.map((id) => ["eventParticipantIds", id]),
          ]).toString(),
        },
      ),
      params,
    } as Parameters<typeof action>[0])

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: {
        id: "admin-1",
        permissions: [PERMISSIONS.ADMIN_PANEL, PERMISSIONS.PAYMENTS_MANAGE],
      },
    } as Awaited<ReturnType<typeof getAdminContext>>)
  })

  it("sends for the ticked participants of this event, as the admin", async () => {
    vi.mocked(sendBulkPaymentOffers).mockResolvedValue({
      success: true,
      sent: [{ id: "ep-1", name: "Ana" }],
      skipped: [{ reason: "paid", people: [{ id: "ep-2", name: "Bia" }] }],
      failed: [],
      delivery: Promise.resolve(),
    })

    const result = await runBulk(["ep-1", "ep-2"])

    expect(sendBulkPaymentOffers).toHaveBeenCalledWith({
      eventId: params.id,
      eventParticipantIds: ["ep-1", "ep-2"],
      createdBy: "admin-1",
    })
    // The pending deliveries stay on the server: a promise is not action data.
    expect(result).toEqual({
      success: true,
      intent: "payment-offer-bulk",
      bulk: {
        sent: [{ id: "ep-1", name: "Ana" }],
        skipped: [{ reason: "paid", people: [{ id: "ep-2", name: "Bia" }] }],
        failed: [],
      },
    })
  })

  it("hands back the refusal as an error", async () => {
    vi.mocked(sendBulkPaymentOffers).mockResolvedValue({
      success: false,
      error: "Os pagamentos online estão desligados.",
    })

    const result = await runBulk(["ep-1"])

    expect(result).toEqual({
      success: false,
      intent: "payment-offer-bulk",
      errors: [{ message: "Os pagamentos online estão desligados." }],
    })
  })

  it("refuses someone in the admin area without payments.manage", async () => {
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: {
        id: "interviewer-1",
        permissions: [PERMISSIONS.ADMIN_PANEL],
      },
    } as unknown as Awaited<ReturnType<typeof getAdminContext>>)

    const result = await runBulk(["ep-1"])

    expect(sendBulkPaymentOffers).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      success: false,
      intent: "payment-offer-bulk",
    })
  })
})

describe("AdminViewEventPage action - non-form body", () => {
  it("answers a JSON body with 415", async () => {
    vi.mocked(getAdminContext).mockResolvedValue(
      {} as Awaited<ReturnType<typeof getAdminContext>>,
    )

    const thrown = await action({
      request: new Request("http://localhost/admin/eventos/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
      params: params,
    } as Parameters<typeof action>[0]).catch((error: unknown) => error)

    expect(thrown).toBeInstanceOf(Response)
    expect((thrown as Response).status).toBe(415)
  })
})
