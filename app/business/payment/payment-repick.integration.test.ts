import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestPayment,
  createTestProfile,
} from "~/test/db-test-utils"

const {
  createAsaasCustomer,
  findAsaasCustomerByCpf,
  createAsaasPayment,
  deleteAsaasPayment,
  deleteAsaasInstallment,
  sendPaymentConfirmedEmail,
  logger,
} = vi.hoisted(() => ({
  createAsaasCustomer: vi.fn(),
  findAsaasCustomerByCpf: vi.fn(),
  createAsaasPayment: vi.fn(),
  deleteAsaasPayment: vi.fn(),
  deleteAsaasInstallment: vi.fn(),
  sendPaymentConfirmedEmail: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

vi.mock("~/business/cms/system-copy.server", async () => {
  const { fallbackSystemCopy } = await import("~/business/cms/system-copy")
  const { paymentSystemCopyPage } = await import(
    "~/business/cms/system-copy-pages"
  )
  return {
    loadPublishedSystemCopy: vi.fn(async () =>
      fallbackSystemCopy(paymentSystemCopyPage),
    ),
  }
})

vi.mock("~/business/payment/online-payments.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/payment/online-payments.server")
  >()),
  isOnlinePaymentsEnabled: async () => true,
}))

vi.mock("~/business/settings/app-settings.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/settings/app-settings.server")
  >()),
  isCardPaymentsEnabled: async () => true,
}))

vi.mock("./provider/asaas/asaas-client.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./provider/asaas/asaas-client.server")>()
  return {
    ...original,
    createAsaasCustomer,
    findAsaasCustomerByCpf,
    createAsaasPayment,
    deleteAsaasPayment,
    deleteAsaasInstallment,
  }
})

vi.mock("./payment-emails.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./payment-emails.server")>()
  return { ...original, sendPaymentConfirmedEmail }
})

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))

import { pickOption } from "./payment-checkout.server"
import { applyWebhookEvent, recordWebhookEvent } from "./payment-webhook.server"
import {
  translateAsaasEvent,
  webhookEventSchema,
} from "./provider/asaas/asaas-webhook.server"

// WEB-176, as it happened in production: a card plan picked, then Pix, and
// Asaas telling about the deleted card charges before the Pix lands.
describe("switching from a card plan to Pix", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let profileId: string
  let participantId: string

  beforeEach(async () => {
    vi.clearAllMocks()
    createAsaasCustomer.mockResolvedValue("cus_repick")
    findAsaasCustomerByCpf.mockResolvedValue(null)
    deleteAsaasPayment.mockResolvedValue(true)
    deleteAsaasInstallment.mockResolvedValue(true)
    sendPaymentConfirmedEmail.mockResolvedValue({ success: true })

    tracker.clear()
    const testId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const event = await createTestEvent(tracker, kysely, {
      title: "Repick Event",
      ticket_price: 22000,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${testId}-repick@example.com`,
      full_name: "Repick Tester",
      cpf: "529.982.247-25",
    })
    profileId = profile.id
    participantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: profile.id,
      })
    ).id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
    await kysely
      .deleteFrom("payment_webhook_events")
      .where("provider_event_id", "like", "evt_test_repick_%")
      .execute()
  })

  async function deliver(event: Record<string, unknown>) {
    const full = { id: `evt_test_repick_${Math.random()}`, ...event }
    const translated = translateAsaasEvent(webhookEventSchema.parse(full))
    const recorded = await recordWebhookEvent(translated, full)
    return applyWebhookEvent(recorded.id, translated)
  }

  it("ends paid, with the participant paid and the receipt queued", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
      base_amount: 22000,
    })

    createAsaasPayment.mockResolvedValueOnce({
      id: "pay_repick_card_1",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_repick_card_1",
      invoiceNumber: "00006001",
      installmentId: "inst_repick",
    })
    await pickOption({ paymentId: payment.id, profileId, optionId: "card_2" })

    createAsaasPayment.mockResolvedValueOnce({
      id: "pay_repick_pix",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_repick_pix",
      invoiceNumber: "00006002",
      installmentId: null,
    })
    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(deleteAsaasInstallment).toHaveBeenCalledWith("inst_repick")

    // Deleting the plan deletes each of its charges, and every one of them
    // still carries the row's id as its externalReference.
    for (const chargeId of ["pay_repick_card_1", "pay_repick_card_2"]) {
      const deleted = await deliver({
        event: "PAYMENT_DELETED",
        payment: {
          id: chargeId,
          installment: "inst_repick",
          externalReference: payment.id,
          value: 110,
        },
      })
      expect(deleted).toMatchObject({ applied: false, reason: "stale_charge" })
    }

    const open = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(open.status).toBe("awaiting_payment")

    const received = await deliver({
      event: "PAYMENT_RECEIVED",
      payment: {
        id: "pay_repick_pix",
        externalReference: payment.id,
        value: 198,
        netValue: 197,
        status: "RECEIVED",
      },
    })
    expect(received.applied).toBe(true)

    const after = await kysely
      .selectFrom("payments")
      .select(["status", "paid_at"])
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("paid")
    expect(after.paid_at).not.toBeNull()

    const participant = await kysely
      .selectFrom("event_participants")
      .select("application_status")
      .where("id", "=", participantId)
      .executeTakeFirstOrThrow()
    expect(participant.application_status).toBe("paid")

    const emails = await kysely
      .selectFrom("payment_emails")
      .select("kind")
      .where("payment_id", "=", payment.id)
      .execute()
    expect(emails.map((email) => email.kind)).toContain("confirmation")
    expect(sendPaymentConfirmedEmail).toHaveBeenCalledTimes(1)
  })
})
