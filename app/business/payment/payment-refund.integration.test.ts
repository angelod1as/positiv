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
const { deleteAsaasPayment, deleteAsaasInstallment, sendPaymentRefundEmail, logger } =
  vi.hoisted(() => ({
    deleteAsaasPayment: vi.fn(),
    deleteAsaasInstallment: vi.fn(),
    sendPaymentRefundEmail: vi.fn(),
    logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
  }))

vi.mock("./provider/asaas/asaas-client.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./provider/asaas/asaas-client.server")>()
  return { ...original, deleteAsaasPayment, deleteAsaasInstallment }
})

vi.mock("./payment-emails.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./payment-emails.server")>()
  return { ...original, sendPaymentRefundEmail }
})

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))

import { AsaasError } from "./provider/asaas/asaas-client.server"
import { cancelPayment } from "./payment-cancel.server"
import { markManualRefunded } from "./payment-refund.server"

describe("markManualRefunded", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let participantId: string

  beforeEach(async () => {
    tracker.clear()
    sendPaymentRefundEmail.mockClear().mockResolvedValue({ success: true })
    const testId = Date.now()
    const event = await createTestEvent(tracker, kysely, {
      title: "Refund Event",
      ticket_price: 20000,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${testId}-refund@example.com`,
      full_name: "Refund Tester",
    })
    participantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: profile.id,
      })
    ).id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("marks a full refund", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: null,
    })
    expect(result.success).toBe(true)

    const after = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()

    expect(after.status).toBe("refunded")
    expect(after.refund_amount).toBe(20000)
    expect(after.refunded_at).not.toBeNull()
    expect(sendPaymentRefundEmail).toHaveBeenCalledWith({
      paymentId: payment.id,
    })
    const queued = await kysely
      .selectFrom("payment_emails")
      .selectAll()
      .where("payment_id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(queued.kind).toBe("refund")
    expect(queued.sent_at).not.toBeNull()
  })

  it("marks a full refund when the amount arrives blank", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    // What the modal posts when the admin takes up the offer to leave the
    // field empty: an empty string, not a missing key.
    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: "",
    })
    expect(result.success).toBe(true)

    const after = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()

    expect(after.status).toBe("refunded")
    expect(after.refund_amount).toBe(20000)
  })

  it("refuses to mark an Asaas payment refunded by hand", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      amount: 20000,
      base_amount: 20000,
      method: "pix",
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: null,
    })
    expect(result.success).toBe(false)

    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("paid")
  })

  it("marks a partial refund", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    await markManualRefunded({ paymentId: payment.id, amount: "50" })

    const after = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()

    expect(after.status).toBe("partially_refunded")
    expect(after.refund_amount).toBe(5000)

    const totals = await kysely
      .selectFrom("event_participant_payments")
      .selectAll()
      .where("event_participant_id", "=", participantId)
      .executeTakeFirstOrThrow()
    expect(totals.net).toBe(15000)
  })

  it("treats a refund of the whole amount as a full one", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: "200",
    })
    expect(result.success).toBe(true)

    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("refunded")
  })

  it("refuses a refund larger than the payment", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: "300",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors[0].message).toMatch(/maior que o valor pago/i)
    }

    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("paid")
  })

  it("refuses to give back money that never arrived", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 0,
      base_amount: 0,
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: null,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      // Not "bigger than the amount paid": nothing was paid to be bigger than.
      expect(result.errors[0].message).toMatch(/maior que zero/i)
    }
  })

  it("refuses to refund a payment that is not paid", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    const result = await markManualRefunded({
      paymentId: payment.id,
      amount: null,
    })
    expect(result.success).toBe(false)
  })

  it("refuses to refund twice", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    await markManualRefunded({ paymentId: payment.id, amount: null })
    const second = await markManualRefunded({
      paymentId: payment.id,
      amount: null,
    })

    expect(second.success).toBe(false)
  })
})

describe("cancelPayment", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let participantId: string
  let profileId: string
  let eventId: string

  beforeEach(async () => {
    tracker.clear()
    deleteAsaasPayment.mockReset()
    deleteAsaasPayment.mockResolvedValue(true)
    deleteAsaasInstallment.mockReset()
    deleteAsaasInstallment.mockResolvedValue(true)
    logger.error.mockClear()
    const testId = Date.now()
    const event = await createTestEvent(tracker, kysely, {
      title: "Cancel Event",
      ticket_price: 20000,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${testId}-cancel@example.com`,
      full_name: "Cancel Tester",
    })
    profileId = profile.id
    eventId = event.id
    participantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: profile.id,
      })
    ).id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("cancels an open charge", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    const result = await cancelPayment({ paymentId: payment.id })
    expect(result.success).toBe(true)

    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("cancelled")
  })

  it("refuses to cancel a paid one", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
    })

    const result = await cancelPayment({ paymentId: payment.id })
    expect(result.success).toBe(false)

    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("paid")
  })

  it("frees the participant to receive a new charge", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    await cancelPayment({ paymentId: payment.id })

    await expect(
      createTestPayment(tracker, kysely, {
        event_participant_id: participantId,
        kind: "online",
        status: "pending",
        amount: null,
        method: null,
        paid_at: null,
      }),
    ).resolves.toBeDefined()
  })

  it("deletes the charge on Asaas as well", async () => {
    const asaasPaymentId = `pay_cancel_${Date.now()}`
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 20000,
      method: "pix",
      paid_at: null,
      provider_charge_id: asaasPaymentId,
    })

    await cancelPayment({ paymentId: payment.id })

    expect(deleteAsaasPayment).toHaveBeenCalledWith(asaasPaymentId)
  })

  it("deletes a card plan whole on Asaas, not just its first installment", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 20000,
      method: "credit_card",
      installment_count: 2,
      paid_at: null,
      provider_charge_id: `pay_cancel_plan_${Date.now()}`,
      provider_plan_id: `inst_cancel_${Date.now()}`,
    })

    await cancelPayment({ paymentId: payment.id })

    expect(deleteAsaasInstallment).toHaveBeenCalledWith(payment.provider_plan_id)
    expect(deleteAsaasPayment).not.toHaveBeenCalled()
  })

  it("calls Asaas for nothing when the charge never reached it", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    await cancelPayment({ paymentId: payment.id })

    expect(deleteAsaasPayment).not.toHaveBeenCalled()
  })

  it("stays cancelled when Asaas refuses the delete", async () => {
    deleteAsaasPayment.mockRejectedValue(new Error("asaas is down"))
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 20000,
      method: "pix",
      paid_at: null,
      provider_charge_id: `pay_cancel_fail_${Date.now()}`,
    })

    const result = await cancelPayment({ paymentId: payment.id })

    expect(result.success).toBe(true)
    const after = await kysely
      .selectFrom("payments")
      .select("status")
      .where("id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(after.status).toBe("cancelled")
    expect(logger.error).toHaveBeenCalled()
  })

  it("logs a refused delete once, with the payment's context", async () => {
    const chargeId = `pay_cancel_fail_${Date.now()}`
    deleteAsaasPayment.mockRejectedValue(
      new AsaasError("DELETE", 404, [], `/payments/${chargeId}`),
    )
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 20000,
      method: "pix",
      paid_at: null,
      provider_charge_id: chargeId,
    })

    await cancelPayment({ paymentId: payment.id })

    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error).toHaveBeenCalledWith(
      "Could not delete the cancelled charge at the payment provider",
      expect.objectContaining({
        profileId,
        paymentId: payment.id,
        eventId,
        eventTitle: "Cancel Event",
        status: "cancelled",
        chargeId,
        provider: { method: "DELETE", path: `/payments/${chargeId}`, status: 404, errors: [] },
      }),
    )
    expect(logger.error.mock.calls[0][1]).not.toHaveProperty("statusBefore")
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain("Cancel Tester")
  })

  it("does not reach Asaas for a charge it refused to cancel", async () => {
    const payment = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 20000,
      base_amount: 20000,
      provider_charge_id: null,
    })

    await cancelPayment({ paymentId: payment.id })

    expect(deleteAsaasPayment).not.toHaveBeenCalled()
  })
})
