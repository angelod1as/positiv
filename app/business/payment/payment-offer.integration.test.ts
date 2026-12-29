import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Selectable } from "kysely"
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
  deleteAsaasPayment,
  deleteAsaasInstallment,
  sendPaymentLinkEmail,
  deliverPaymentEmail,
  outbox,
  logger,
  paymentsEnabled,
} = vi.hoisted(() => ({
  deleteAsaasPayment: vi.fn(),
  deleteAsaasInstallment: vi.fn(),
  sendPaymentLinkEmail: vi.fn(),
  deliverPaymentEmail: vi.fn(),
  outbox: {
    deliver: (async () => ({ sent: false, claimed: false })) as (
      id: string,
    ) => Promise<{ sent: boolean; claimed: boolean }>,
  },
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
  paymentsEnabled: { value: true },
}))

vi.mock("./provider/asaas/asaas-client.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./provider/asaas/asaas-client.server")>()
  return { ...original, deleteAsaasPayment, deleteAsaasInstallment }
})

// The outbox imports all three senders, so the mock has to carry all three
// even though this suite only ever sends the link.
vi.mock("./payment-emails.server", async (importOriginal) => {
  const original = await importOriginal<typeof import("./payment-emails.server")>()
  return { ...original, sendPaymentLinkEmail }
})
// Real delivery by default -- the assertions below read the row it stamps.
// The spy is here so one test can make the delivery itself throw, which no
// amount of mocking the sender can produce: deliverPaymentEmail catches those.
vi.mock("./payment-email-outbox.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./payment-email-outbox.server")>()
  outbox.deliver = original.deliverPaymentEmail
  return { ...original, deliverPaymentEmail }
})
vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))

// The admin switch, pinned per test. Everything else reads the real settings.
vi.mock("~/business/payment/online-payments.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/payment/online-payments.server")
  >()),
  isOnlinePaymentsEnabled: async () => paymentsEnabled.value,
}))

import { paymentsCopy } from "~/copy/payments"
import type { Database } from "~/types/database/kysely.types"
import { AsaasError } from "./provider/asaas/asaas-client.server"
import { registerManualPayment } from "./manual-payment.server"
import { createPaymentOffer, resendPaymentOffer } from "./payment-offer.server"

describe("createPaymentOffer", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let eventId: string
  let participantId: string
  let adminId: string
  let counter = 0

  const makeParticipant = async (
    overrides: Record<string, unknown> = {},
    profileOverrides: Record<string, unknown> = {},
  ) => {
    counter += 1
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-${counter}-offer@example.com`,
      full_name: "Offer Tester",
      ...profileOverrides,
    })
    const participant = await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profile.id,
      spot_type: "regular",
      application_status: "talking",
      ...overrides,
    })
    return participant.id
  }

  beforeEach(async () => {
    tracker.clear()
    counter += 1
    paymentsEnabled.value = true
    deleteAsaasPayment.mockReset()
    deleteAsaasPayment.mockResolvedValue(true)
    deleteAsaasInstallment.mockReset()
    deleteAsaasInstallment.mockResolvedValue(true)
    sendPaymentLinkEmail.mockReset()
    sendPaymentLinkEmail.mockResolvedValue({ success: true })
    deliverPaymentEmail.mockReset()
    deliverPaymentEmail.mockImplementation((id: string) => outbox.deliver(id))
    logger.error.mockClear()

    const event = await createTestEvent(tracker, kysely, {
      title: "Offer Event",
      ticket_price: 22000,
    })
    eventId = event.id

    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-${counter}-admin@example.com`,
      full_name: "Offer Admin",
    })
    adminId = admin.id

    participantId = await makeParticipant()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  async function paymentsFor(id: string) {
    const rows = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("event_participant_id", "=", id)
      .orderBy("created_at", "asc")
      .execute()
    rows.forEach((row) => tracker.track("payments", row.id))
    return rows
  }

  const statusOf = async (id: string) =>
    (
      await kysely
        .selectFrom("event_participants")
        .select("application_status")
        .where("id", "=", id)
        .executeTakeFirstOrThrow()
    ).application_status

  it("opens a charge for the ticket price and emails the link", async () => {
    const result = await createPaymentOffer({
      eventParticipantId: participantId,
      createdBy: adminId,
    })

    expect(result.success).toBe(true)

    const [payment] = await paymentsFor(participantId)
    expect(payment).toMatchObject({
      kind: "online",
      status: "pending",
      base_amount: 22000,
      amount: null,
      method: null,
      created_by: adminId,
    })
    // This event has no time_payment_end, so the charge falls back to seven
    // days -- not merely "in the future". The expiry cron and the deadline in
    // the email both read this.
    const sevenDays = 7 * 24 * 60 * 60 * 1000
    expect(new Date(payment.due_at).getTime()).toBeGreaterThan(
      Date.now() + sevenDays - 60_000,
    )
    expect(new Date(payment.due_at).getTime()).toBeLessThan(
      Date.now() + sevenDays + 60_000,
    )
    expect(sendPaymentLinkEmail).toHaveBeenCalledTimes(1)
    // The email is owed by the same transaction that opened the charge, so a
    // send that never happened stays findable.
    const queued = await kysely
      .selectFrom("payment_emails")
      .selectAll()
      .where("payment_id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(queued.kind).toBe("link")
    expect(queued.sent_at).not.toBeNull()
  })

  it("expires the charge on the event's payment due date", async () => {
    const paymentEnd = new Date(
      Date.now() + 15 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const event = await createTestEvent(tracker, kysely, {
      title: "Due-date Event",
      ticket_price: 22000,
      time_payment_end: paymentEnd,
    })
    const participant = await makeParticipant({ event_id: event.id })

    await createPaymentOffer({ eventParticipantId: participant })

    const [payment] = await paymentsFor(participant)
    expect(new Date(payment.due_at).getTime()).toBe(
      new Date(paymentEnd).getTime(),
    )
  })

  it("floors a past due date to the minimum window", async () => {
    const paymentEnd = new Date(
      Date.now() - 2 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const event = await createTestEvent(tracker, kysely, {
      title: "Past-due Event",
      ticket_price: 22000,
      time_payment_end: paymentEnd,
    })
    const participant = await makeParticipant({ event_id: event.id })

    await createPaymentOffer({ eventParticipantId: participant })

    const [payment] = await paymentsFor(participant)
    const threeDays = 3 * 24 * 60 * 60 * 1000
    expect(new Date(payment.due_at).getTime()).toBeGreaterThan(
      Date.now() + threeDays - 60_000,
    )
    expect(new Date(payment.due_at).getTime()).toBeLessThan(
      Date.now() + threeDays + 60_000,
    )
  })

  it("floors a due date closer than the minimum window", async () => {
    const paymentEnd = new Date(
      Date.now() + 1 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const event = await createTestEvent(tracker, kysely, {
      title: "Close-due Event",
      ticket_price: 22000,
      time_payment_end: paymentEnd,
    })
    const participant = await makeParticipant({ event_id: event.id })

    await createPaymentOffer({ eventParticipantId: participant })

    const [payment] = await paymentsFor(participant)
    const threeDays = 3 * 24 * 60 * 60 * 1000
    expect(new Date(payment.due_at).getTime()).toBeGreaterThan(
      Date.now() + threeDays - 60_000,
    )
    expect(new Date(payment.due_at).getTime()).toBeLessThan(
      Date.now() + threeDays + 60_000,
    )
  })

  it("uses a custom amount when the admin gives one", async () => {
    await createPaymentOffer({
      eventParticipantId: participantId,
      baseAmount: "110",
    })

    const [payment] = await paymentsFor(participantId)
    expect(payment.base_amount).toBe(11000)
  })

  it.each(["pending", "talking", "think_better", "no_response"])(
    "moves the funnel forward from %s",
    async (from) => {
      const participant = await makeParticipant({ application_status: from })

      await createPaymentOffer({ eventParticipantId: participant })

      expect(await statusOf(participant)).toBe("sent_payment_data")
    },
  )

  // paid, sent_rules and finalised are the statuses at or past the money.
  // Everything else -- including the stalls, "Pensar melhor" and "Nao
  // Respondeu" -- happens during the conversation, before it.
  it.each(["paid", "sent_rules", "finalised"])(
    "leaves %s alone, since it comes after the payment",
    async (from) => {
      const participant = await makeParticipant({ application_status: from })

      await createPaymentOffer({ eventParticipantId: participant })

      expect(await statusOf(participant)).toBe(from)
      expect(await paymentsFor(participant)).toHaveLength(1)
    },
  )

  it.each(["social", "staff"])(
    "opens a charge for a %s spot at the amount the admin gives",
    async (spotType) => {
      const participant = await makeParticipant({ spot_type: spotType })

      const result = await createPaymentOffer({
        eventParticipantId: participant,
        baseAmount: "80",
      })

      expect(result.success).toBe(true)
      const [payment] = await paymentsFor(participant)
      expect(payment.base_amount).toBe(8000)
      expect(sendPaymentLinkEmail).toHaveBeenCalled()
    },
  )

  // A social or staff spot pays what was agreed with that person, never the
  // ticket price by default.
  it.each(["social", "staff"])(
    "asks for an amount instead of charging a %s spot the ticket price",
    async (spotType) => {
      const participant = await makeParticipant({ spot_type: spotType })

      const result = await createPaymentOffer({
        eventParticipantId: participant,
        baseAmount: "",
      })

      expect(result.success).toBe(false)
      expect(await paymentsFor(participant)).toHaveLength(0)
      if (!result.success) {
        expect(result.errors[0]?.message).toBe(
          paymentsCopy.errors.amountRequiredForSpot,
        )
      }
    },
  )

  it.each(["social", "staff"])(
    "refuses a charge of zero for a %s spot",
    async (spotType) => {
      const participant = await makeParticipant({ spot_type: spotType })

      const result = await createPaymentOffer({
        eventParticipantId: participant,
        baseAmount: "0",
      })

      expect(result.success).toBe(false)
      expect(await paymentsFor(participant)).toHaveLength(0)
      if (!result.success) {
        expect(result.errors[0]?.message).toBe(paymentsCopy.errors.amountTooLow)
      }
    },
  )

  it("refuses when there is no price and no custom amount", async () => {
    const free = await createTestEvent(tracker, kysely, {
      title: "Free Event",
      ticket_price: null,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-free@example.com`,
      full_name: "Free",
    })
    const participant = await createTestEventParticipant(tracker, kysely, {
      event_id: free.id,
      profile_id: profile.id,
      spot_type: "regular",
    })

    const result = await createPaymentOffer({
      eventParticipantId: participant.id,
    })

    expect(result.success).toBe(false)
    expect(await paymentsFor(participant.id)).toHaveLength(0)
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(paymentsCopy.errors.noAmount)
    }
  })

  // What the modal actually posts for an event with no price: a blank field,
  // not an absent one.
  it("reads a blank amount as no amount at all", async () => {
    const free = await createTestEvent(tracker, kysely, {
      title: "Free Event",
      ticket_price: null,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-blank@example.com`,
      full_name: "Blank",
    })
    const participant = await createTestEventParticipant(tracker, kysely, {
      event_id: free.id,
      profile_id: profile.id,
      spot_type: "regular",
    })

    const result = await createPaymentOffer({
      eventParticipantId: participant.id,
      baseAmount: "",
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(paymentsCopy.errors.noAmount)
    }
  })

  it("refuses a base amount of zero, and says why", async () => {
    const result = await createPaymentOffer({
      eventParticipantId: participantId,
      baseAmount: "0",
    })

    expect(result.success).toBe(false)
    expect(await paymentsFor(participantId)).toHaveLength(0)
    // The event has a price; telling the admin it does not would be a lie,
    // and the modal shows this sentence to her verbatim.
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(paymentsCopy.errors.amountTooLow)
    }
  })

  it("says so when the amount cannot be read at all", async () => {
    const result = await createPaymentOffer({
      eventParticipantId: participantId,
      baseAmount: "cento e cinquenta",
    })

    expect(result.success).toBe(false)
    expect(await paymentsFor(participantId)).toHaveLength(0)
    // Not "it must be greater than zero": nothing was read, so nothing was
    // compared to zero.
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(
        paymentsCopy.errors.amountUnreadable,
      )
    }
  })

  it("replaces the open charge instead of adding a second one", async () => {
    await createPaymentOffer({ eventParticipantId: participantId })
    await createPaymentOffer({
      eventParticipantId: participantId,
      baseAmount: "150",
    })

    const rows = await paymentsFor(participantId)
    expect(rows).toHaveLength(2)
    expect(rows[0].status).toBe("cancelled")
    expect(rows[1]).toMatchObject({ status: "pending", base_amount: 15000 })
  })

  it("deletes the Asaas charge of the one it replaced", async () => {
    await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 23000,
      method: "pix",
      paid_at: null,
      provider_charge_id: `pay_old_${Date.now()}`,
    })

    await createPaymentOffer({ eventParticipantId: participantId })

    expect(deleteAsaasPayment).toHaveBeenCalledTimes(1)
  })

  it("deletes the whole Asaas card plan of the one it replaced", async () => {
    const planId = `inst_old_${Date.now()}`
    await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 23000,
      method: "credit_card",
      installment_count: 2,
      paid_at: null,
      provider_charge_id: `pay_old_${Date.now()}`,
      provider_plan_id: planId,
    })

    await createPaymentOffer({ eventParticipantId: participantId })

    expect(deleteAsaasInstallment).toHaveBeenCalledWith(planId)
    expect(deleteAsaasPayment).not.toHaveBeenCalled()
  })

  it("survives Asaas refusing the delete", async () => {
    deleteAsaasPayment.mockRejectedValue(new Error("asaas is down"))
    await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 23000,
      method: "pix",
      paid_at: null,
      provider_charge_id: `pay_old_${Date.now()}`,
    })

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
    })

    expect(result.success).toBe(true)
    const rows = await paymentsFor(participantId)
    expect(rows[0].status).toBe("cancelled")
    expect(rows[1].status).toBe("pending")
    expect(logger.error).toHaveBeenCalled()
  })

  it("logs a refused delete once, with the replaced payment's context", async () => {
    const chargeId = `pay_old_${Date.now()}`
    deleteAsaasPayment.mockRejectedValue(
      new AsaasError("DELETE", 404, [], `/payments/${chargeId}`),
    )
    const old = await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status: "awaiting_payment",
      amount: 23000,
      method: "pix",
      paid_at: null,
      provider_charge_id: chargeId,
    })

    await createPaymentOffer({ eventParticipantId: participantId })

    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error).toHaveBeenCalledWith(
      "Could not delete the replaced charge at the payment provider",
      expect.objectContaining({
        paymentId: old.id,
        eventId,
        eventTitle: "Offer Event",
        status: "cancelled",
        method: "pix",
        amount: 23000,
        chargeId,
        provider: { method: "DELETE", path: `/payments/${chargeId}`, status: 404, errors: [] },
      }),
    )
  })

  it("leaves a paid charge alone and refuses", async () => {
    await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 22000,
    })

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
    })

    expect(result.success).toBe(false)
    expect(deleteAsaasPayment).not.toHaveBeenCalled()
    expect(await paymentsFor(participantId)).toHaveLength(1)
  })

  it("opens no online charge for someone exempted from the CPF", async () => {
    const exemptId = await makeParticipant({}, { cpf_exempt: true })

    const result = await createPaymentOffer({ eventParticipantId: exemptId })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(paymentsCopy.errors.cpfExemptManualOnly)
    }
    expect(await paymentsFor(exemptId)).toHaveLength(0)
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()
  })

  it("does nothing but succeed when payments are switched off", async () => {
    paymentsEnabled.value = false

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
    })

    expect(result.success).toBe(true)
    expect(await paymentsFor(participantId)).toHaveLength(0)
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()
    expect(await statusOf(participantId)).toBe("talking")
  })

  it("keeps the charge when the email fails", async () => {
    sendPaymentLinkEmail.mockResolvedValue({ success: false })

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
    })

    expect(result.success).toBe(true)
    if (result.success) expect(result.data.emailSent).toBe(false)
    expect(await paymentsFor(participantId)).toHaveLength(1)
  })

  // A throw here is the database going away mid-delivery, not a send that
  // failed -- deliverPaymentEmail catches those itself. The charge is already
  // committed, and an error in the admin's face invites a retry that cancels
  // the good charge and opens another.
  it("keeps the charge when the delivery itself throws", async () => {
    deliverPaymentEmail.mockRejectedValueOnce(new Error("the database went away"))

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
    })

    expect(result.success).toBe(true)
    if (result.success) expect(result.data.emailSent).toBe(false)
    expect(await paymentsFor(participantId)).toHaveLength(1)
    expect(logger.error).toHaveBeenCalled()
  })

  // They queue on the participant's row lock rather than racing, so the second
  // one replaces the first exactly as a deliberate re-price would -- two
  // charges opened, one of them cancelled, one left live. What must never
  // happen is two live at once, which is what the partial unique index would
  // refuse if the lock ever stopped holding them apart.
  it("serialises two concurrent offers into one live charge", async () => {
    const results = await Promise.allSettled([
      createPaymentOffer({ eventParticipantId: participantId }),
      createPaymentOffer({ eventParticipantId: participantId }),
    ])

    const rows = await paymentsFor(participantId)
    const active = rows.filter((row) =>
      ["pending", "awaiting_payment"].includes(row.status),
    )
    expect(active).toHaveLength(1)

    // Two rows, both written: they queued. If the lock ever stopped holding
    // them apart they would race, the loser would die on the partial unique
    // index, and only one row would exist. `allSettled` alone proves nothing
    // here -- applySchema turns every throw into a refusal, so both are
    // always "fulfilled".
    expect(rows).toHaveLength(2)
    expect(
      results.every(
        (result) => result.status === "fulfilled" && result.value.success,
      ),
    ).toBe(true)
  })

  // Not a reproduction -- a race does not reproduce on demand -- but the
  // invariant it protects: whoever gets the participant's row lock first
  // wins, and the loser sees what the winner wrote.
  it("refuses a paid participant even when the admin confirms", async () => {
    await createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      amount: 22000,
    })

    const result = await createPaymentOffer({
      eventParticipantId: participantId,
      confirmAfterRefund: true,
    })

    expect(result.success === false && result.errors[0]?.message).toBe(
      paymentsCopy.errors.alreadyPaid,
    )
    expect(await paymentsFor(participantId)).toHaveLength(1)
  })

  const refundedPayment = (status: "refunded" | "partially_refunded") =>
    createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      status,
      amount: 22000,
      refund_amount: status === "refunded" ? 22000 : 5000,
      refunded_at: new Date().toISOString(),
    })

  it.each(["refunded", "partially_refunded"] as const)(
    "asks for confirmation before charging again after a payment was %s",
    async (status) => {
      await refundedPayment(status)

      const result = await createPaymentOffer({
        eventParticipantId: participantId,
      })

      expect(result.success === false && result.errors[0]?.message).toBe(
        paymentsCopy.errors.confirmChargeAfterRefund,
      )
      expect(await paymentsFor(participantId)).toHaveLength(1)
    },
  )

  it.each(["refunded", "partially_refunded"] as const)(
    "charges again once the admin confirms, after a payment was %s",
    async (status) => {
      await refundedPayment(status)

      const result = await createPaymentOffer({
        eventParticipantId: participantId,
        confirmAfterRefund: true,
      })

      expect(result.success).toBe(true)
      const rows = await paymentsFor(participantId)
      expect(rows.map((row) => row.status)).toEqual([status, "pending"])
    },
  )

  it("never leaves a participant both paid and holding an open charge", async () => {
    await Promise.allSettled([
      createPaymentOffer({ eventParticipantId: participantId }),
      registerManualPayment({
        eventParticipantId: participantId,
        amount: "220",
        method: "pix",
        paidAt: "2026-09-01",
      }),
    ])

    const rows = await paymentsFor(participantId)
    const paid = rows.some((row) =>
      ["paid", "partially_refunded"].includes(row.status),
    )
    const active = rows.some((row) =>
      ["pending", "awaiting_payment"].includes(row.status),
    )

    expect(paid && active).toBe(false)
  })
})

describe("resendPaymentOffer", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let participantId: string
  let counter = 0

  beforeEach(async () => {
    tracker.clear()
    counter += 1
    sendPaymentLinkEmail.mockReset()
    sendPaymentLinkEmail.mockResolvedValue({ success: true })
    deliverPaymentEmail.mockReset()
    deliverPaymentEmail.mockImplementation((id: string) => outbox.deliver(id))

    const event = await createTestEvent(tracker, kysely, {
      title: "Resend Event",
      ticket_price: 22000,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-${counter}-resend@example.com`,
      full_name: "Resend Tester",
    })
    participantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: profile.id,
        spot_type: "regular",
      })
    ).id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const chargeWith = (status: Selectable<Database["payments"]>["status"]) =>
    createTestPayment(tracker, kysely, {
      event_participant_id: participantId,
      kind: "online",
      status,
      base_amount: 22000,
      amount: status === "paid" ? 22000 : null,
      method: status === "paid" ? "pix" : null,
      paid_at: status === "paid" ? new Date().toISOString() : null,
    })

  it("sends the same link again without opening a second charge", async () => {
    const payment = await chargeWith("pending")

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(true)
    expect(sendPaymentLinkEmail).toHaveBeenCalledWith({ paymentId: payment.id })

    const rows = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("event_participant_id", "=", participantId)
      .execute()
    expect(rows).toHaveLength(1)
    expect(rows[0].due_at).toEqual(payment.due_at)
  })

  it("leaves one owed link when resent twice while sends are failing", async () => {
    const payment = await chargeWith("pending")
    sendPaymentLinkEmail.mockResolvedValue({ success: false })

    await resendPaymentOffer({ paymentId: payment.id })
    await resendPaymentOffer({ paymentId: payment.id })

    const owed = await kysely
      .selectFrom("payment_emails")
      .select("id")
      .where("payment_id", "=", payment.id)
      .where("kind", "=", "link")
      .where("sent_at", "is", null)
      .execute()
    expect(owed).toHaveLength(1)
    expect(sendPaymentLinkEmail).toHaveBeenCalledTimes(2)
  })

  it("resends for a charge the participant already picked an option on", async () => {
    const payment = await chargeWith("awaiting_payment")

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(true)
  })

  it("sends no link to someone exempted from the CPF", async () => {
    const payment = await chargeWith("pending")
    await kysely
      .updateTable("profiles")
      .set({ cpf_exempt: true })
      .where(
        "id",
        "=",
        kysely
          .selectFrom("event_participants")
          .select("profile_id")
          .where("id", "=", participantId),
      )
      .execute()

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors[0]?.message).toBe(paymentsCopy.errors.cpfExemptManualOnly)
    }
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()
  })

  it("refuses a charge that is no longer open", async () => {
    const payment = await chargeWith("cancelled")

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(false)
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()
  })

  it("sends nothing while payments are switched off", async () => {
    const payment = await chargeWith("pending")
    paymentsEnabled.value = false

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(true)
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()

    paymentsEnabled.value = true
  })

  it("answers instead of throwing when the delivery throws", async () => {
    const payment = await chargeWith("pending")
    deliverPaymentEmail.mockRejectedValueOnce(new Error("the database went away"))

    const result = await resendPaymentOffer({ paymentId: payment.id })

    expect(result.success).toBe(true)
    if (result.success) expect(result.data.emailSent).toBe(false)
  })

  it("refuses a payment that is not there", async () => {
    const result = await resendPaymentOffer({
      paymentId: "00000000-0000-0000-0000-000000000000",
    })

    expect(result.success).toBe(false)
  })
})
