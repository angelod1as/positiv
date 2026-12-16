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

const { sendPaymentLinkEmail, logger, paymentsEnabled } = vi.hoisted(() => ({
  sendPaymentLinkEmail: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
  // offAfterCalls turns the switch off partway, to reach the mid-send branch.
  paymentsEnabled: { value: true, calls: 0, offAfterCalls: null as number | null },
}))

// The outbox imports all three senders, so the mock carries all three even
// though only the link is ever sent here. No real email leaves.
vi.mock("./payment-emails.server", async (importOriginal) => {
  const original = await importOriginal<typeof import("./payment-emails.server")>()
  return { ...original, sendPaymentLinkEmail }
})
vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))
vi.mock("~/business/payment/online-payments.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/payment/online-payments.server")
  >()),
  isOnlinePaymentsEnabled: async () => {
    paymentsEnabled.calls += 1
    const switchedOff =
      paymentsEnabled.offAfterCalls !== null &&
      paymentsEnabled.calls > paymentsEnabled.offAfterCalls
    return switchedOff ? false : paymentsEnabled.value
  },
}))

import { paymentsCopy } from "~/copy/payments"
import {
  BULK_PAYMENT_OFFER_LIMIT,
  BULK_PAYMENT_OFFER_MAX_SELECTION,
} from "./bulk-payment-offer"
import { sendBulkPaymentOffers } from "./bulk-payment-offer.server"
import { openPaymentOffer } from "./payment-offer.server"

describe("sendBulkPaymentOffers", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let eventId: string
  let adminId: string
  let counter = 0

  const makeParticipant = async (
    overrides: Record<string, unknown> = {},
    profileOverrides: Record<string, unknown> = {},
  ) => {
    counter += 1
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-${counter}-bulk@example.com`,
      full_name: `Bulk Tester ${counter}`,
      approved_to_attend: "approved",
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

  async function paymentsFor(id: string) {
    const rows = await kysely
      .selectFrom("payments")
      .selectAll()
      .where("event_participant_id", "=", id)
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

  beforeEach(async () => {
    tracker.clear()
    paymentsEnabled.value = true
    paymentsEnabled.calls = 0
    paymentsEnabled.offAfterCalls = null
    sendPaymentLinkEmail.mockReset()
    sendPaymentLinkEmail.mockResolvedValue({ success: true })
    logger.error.mockClear()

    const event = await createTestEvent(tracker, kysely, {
      title: "Bulk Event",
      ticket_price: 22000,
    })
    eventId = event.id

    counter += 1
    const admin = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${Date.now()}-${counter}-bulk-admin@example.com`,
      full_name: "Bulk Admin",
    })
    adminId = admin.id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("opens a charge for each eligible person, moves their status and emails the link", async () => {
    const first = await makeParticipant()
    const second = await makeParticipant({ application_status: "pending" })

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [first, second],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent.map((person) => person.id).sort()).toEqual(
      [first, second].sort(),
    )
    expect(result.skipped).toEqual([])
    expect(result.failed).toEqual([])

    for (const id of [first, second]) {
      const [payment] = await paymentsFor(id)
      expect(payment).toMatchObject({
        kind: "online",
        status: "pending",
        base_amount: 22000,
        created_by: adminId,
      })
      expect(await statusOf(id)).toBe("sent_payment_data")
    }

    // The links go out after the answer, from the same outbox the individual
    // send uses.
    await result.delivery
    expect(sendPaymentLinkEmail).toHaveBeenCalledTimes(2)
  })

  it("touches nobody the bulk rule turns away, and says why", async () => {
    const eligible = await makeParticipant()
    const staff = await makeParticipant({ spot_type: "staff" })
    const notApproved = await makeParticipant(
      {},
      { approved_to_attend: "pending" },
    )
    const exempt = await makeParticipant({}, { cpf_exempt: true })
    const withdrew = await makeParticipant({ attendance_status: "withdrew" })
    const paid = await makeParticipant({ application_status: "paid" })
    await createTestPayment(tracker, kysely, { event_participant_id: paid })
    const refunded = await makeParticipant()
    await createTestPayment(tracker, kysely, {
      event_participant_id: refunded,
      status: "refunded",
      amount: 22000,
      refund_amount: 22000,
      refunded_at: new Date().toISOString(),
    })

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [
        eligible,
        staff,
        notApproved,
        exempt,
        withdrew,
        paid,
        refunded,
      ],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent.map((person) => person.id)).toEqual([eligible])
    const skippedIds = Object.fromEntries(
      result.skipped.map(({ reason, people }) => [
        reason,
        people.map((person) => person.id),
      ]),
    )
    // The same order the confirmation dialog lists them in.
    expect(result.skipped.map(({ reason }) => reason)).toEqual([
      "not_approved",
      "withdrew",
      "special_spot",
      "cpf_exempt",
      "paid",
      "refunded",
    ])
    expect(skippedIds).toEqual({
      special_spot: [staff],
      not_approved: [notApproved],
      cpf_exempt: [exempt],
      withdrew: [withdrew],
      paid: [paid],
      refunded: [refunded],
    })

    for (const id of [staff, notApproved, exempt, withdrew]) {
      expect(await paymentsFor(id)).toEqual([])
      expect(await statusOf(id)).toBe("talking")
    }
    expect(await paymentsFor(paid)).toHaveLength(1)
    expect(await paymentsFor(refunded)).toHaveLength(1)
    await result.delivery
  })

  it("leaves an open link alone instead of replacing it", async () => {
    const holder = await makeParticipant({
      application_status: "sent_payment_data",
    })
    const open = await createTestPayment(tracker, kysely, {
      event_participant_id: holder,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [holder],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent).toEqual([])
    expect(result.skipped).toEqual([
      { reason: "open_link", people: [expect.objectContaining({ id: holder })] },
    ])
    const payments = await paymentsFor(holder)
    expect(payments).toEqual([expect.objectContaining({ id: open.id, status: "pending" })])
    await result.delivery
    expect(sendPaymentLinkEmail).not.toHaveBeenCalled()
  })

  // The bulk send reads who holds an open link before it opens anything, so a
  // link sent individually in between has to be caught under the lock.
  it("keeps an open link that appeared after the read, when asked to", async () => {
    const holder = await makeParticipant()
    const open = await createTestPayment(tracker, kysely, {
      event_participant_id: holder,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
    })

    const opened = await openPaymentOffer(
      {
        eventParticipantId: holder,
        baseAmount: null,
        createdBy: adminId,
        confirmAfterRefund: false,
      },
      { keepOpenLink: true },
    )

    expect(opened).toEqual({ created: false, reason: "open_link" })
    expect(await paymentsFor(holder)).toEqual([
      expect.objectContaining({ id: open.id, status: "pending" }),
    ])
  })

  it("names a ticked participant it could not find as failed", async () => {
    const other = await createTestEvent(tracker, kysely, {
      title: "Elsewhere Event",
      ticket_price: 22000,
    })
    const stranger = await makeParticipant({ event_id: other.id })

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [stranger],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.failed).toEqual([
      {
        id: stranger,
        name: paymentsCopy.bulk.unknownPerson,
        message: paymentsCopy.errors.participantNotFound,
      },
    ])
  })

  // A tampered or stale form must not reach Postgres as a malformed uuid.
  it("names an id that is not a participant id as failed", async () => {
    const id = await makeParticipant()

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: ["not-a-uuid", id],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent.map((person) => person.id)).toEqual([id])
    expect(result.failed).toEqual([
      {
        id: "not-a-uuid",
        name: paymentsCopy.bulk.unknownPerson,
        message: paymentsCopy.errors.participantNotFound,
      },
    ])
    await result.delivery
  })

  it("refuses a selection larger than any event", async () => {
    const ids = Array.from(
      { length: BULK_PAYMENT_OFFER_MAX_SELECTION + 1 },
      () => crypto.randomUUID(),
    )

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: ids,
      createdBy: adminId,
    })

    expect(result).toEqual({
      success: false,
      error: paymentsCopy.bulk.errors.selectionTooLarge,
    })
  })

  it("ignores participants of another event", async () => {
    const other = await createTestEvent(tracker, kysely, {
      title: "Other Event",
      ticket_price: 22000,
    })
    const stranger = await makeParticipant({ event_id: other.id })

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [stranger],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent).toEqual([])
    expect(await paymentsFor(stranger)).toEqual([])
  })

  it("keeps the charge and status when the email fails, leaving it queued for the sweep", async () => {
    sendPaymentLinkEmail.mockResolvedValue({ success: false })
    const id = await makeParticipant()

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [id],
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    await result.delivery
    expect(result.sent.map((person) => person.id)).toEqual([id])
    expect(await statusOf(id)).toBe("sent_payment_data")

    const [payment] = await paymentsFor(id)
    const queued = await kysely
      .selectFrom("payment_emails")
      .selectAll()
      .where("payment_id", "=", payment.id)
      .executeTakeFirstOrThrow()
    expect(queued.sent_at).toBeNull()
    expect(queued.attempts).toBe(1)
  })

  it("refuses an event without a ticket price", async () => {
    await kysely
      .updateTable("events")
      .set({ ticket_price: null })
      .where("id", "=", eventId)
      .execute()
    const id = await makeParticipant()

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [id],
      createdBy: adminId,
    })

    expect(result).toEqual({
      success: false,
      error: paymentsCopy.bulk.errors.noTicketPrice,
    })
    expect(await paymentsFor(id)).toEqual([])
  })

  it("refuses while online payments are off", async () => {
    paymentsEnabled.value = false
    const id = await makeParticipant()

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: [id],
      createdBy: adminId,
    })

    expect(result).toEqual({
      success: false,
      error: paymentsCopy.bulk.errors.disabled,
    })
    expect(await paymentsFor(id)).toEqual([])
  })

  it("stops and names everyone left when payments are switched off midway", async () => {
    const ids = [
      await makeParticipant(),
      await makeParticipant(),
      await makeParticipant(),
    ]
    // One read by the send itself, one by the first offer; then off.
    paymentsEnabled.offAfterCalls = 2

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: ids,
      createdBy: adminId,
    })

    if (!result.success) throw new Error(result.error)
    expect(result.sent).toHaveLength(1)
    expect(result.failed).toHaveLength(2)
    expect(
      result.failed.every(
        ({ message }) => message === paymentsCopy.bulk.errors.disabled,
      ),
    ).toBe(true)
    // Once off, no other offer is even attempted.
    expect(paymentsEnabled.calls).toBe(3)
    await result.delivery
  })

  it("refuses more eligible people than one send allows", async () => {
    const ids = await Promise.all(
      Array.from({ length: BULK_PAYMENT_OFFER_LIMIT + 1 }, () =>
        makeParticipant(),
      ),
    )

    const result = await sendBulkPaymentOffers({
      eventId,
      eventParticipantIds: ids,
      createdBy: adminId,
    })

    expect(result).toEqual({
      success: false,
      error: paymentsCopy.bulk.overLimit(BULK_PAYMENT_OFFER_LIMIT),
    })
    expect(await paymentsFor(ids[0])).toEqual([])
  })
})
