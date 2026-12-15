import { db } from "~/lib/supabase/db.server"
import { paymentsCopy } from "~/copy/payments"
import { isOnlinePaymentsEnabled } from "./online-payments.server"
import { deliverPaymentEmail } from "./payment-email-outbox.server"
import { paymentLogger as logger } from "./payment-logger.server"
import { openPaymentOffer } from "./payment-offer.server"
import {
  BULK_PAYMENT_OFFER_LIMIT,
  bulkPaymentSkipReason,
  type BulkSkipReason,
} from "./bulk-payment-offer"

type Person = { id: string; name: string }

export type BulkPaymentOfferResult =
  | { success: false; error: string }
  | {
      success: true
      sent: Person[]
      skipped: { reason: BulkSkipReason; people: Person[] }[]
      failed: (Person & { message: string })[]
      /**
       * The queued links going out, one after another, after the answer. Only
       * tests wait on it: the outbox sweep sends whatever this leaves behind.
       */
      delivery: Promise<void>
    }

/**
 * The links, sent after the admin has their answer. Sequential, so a hundred
 * of them never open a hundred connections to the mail service at once. A
 * failed send stays queued, and the sweep retries it.
 */
async function deliverInBackground(emailIds: string[]) {
  for (const emailId of emailIds) {
    try {
      await deliverPaymentEmail(emailId)
    } catch (error) {
      logger.error("A bulk payment link was queued, but could not be delivered", {
        paymentEmailId: emailId,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

/**
 * "Enviar dados de pagamento" for many participants of one event at once.
 * Each one gets what the individual "Enviar cobrança" gives -- a charge at the
 * ticket price, the status moved to sent_payment_data, the link email -- and
 * nobody the bulk rule turns away is touched. Only the charges are made before
 * answering; the emails follow, so the admin is not kept waiting on them.
 */
export async function sendBulkPaymentOffers({
  eventId,
  eventParticipantIds,
  createdBy,
}: {
  eventId: string
  eventParticipantIds: string[]
  createdBy: string | null
}): Promise<BulkPaymentOfferResult> {
  const ids = [...new Set(eventParticipantIds)]

  if (ids.length === 0) {
    return { success: false, error: paymentsCopy.bulk.errors.nobodySelected }
  }

  if (!(await isOnlinePaymentsEnabled())) {
    return { success: false, error: paymentsCopy.bulk.errors.disabled }
  }

  const event = await db
    .selectFrom("events")
    .select("ticket_price")
    .where("id", "=", eventId)
    .executeTakeFirst()

  if (!event?.ticket_price) {
    return { success: false, error: paymentsCopy.bulk.errors.noTicketPrice }
  }

  const rows = await db
    .selectFrom("event_participants as ep")
    .innerJoin("profiles as p", "p.id", "ep.profile_id")
    .leftJoin(
      "event_participant_payments as epp",
      "epp.event_participant_id",
      "ep.id",
    )
    .select([
      "ep.id",
      "ep.attendance_status",
      "ep.application_status",
      "ep.spot_type",
      "p.full_name",
      "p.social_name",
      "p.approved_to_attend",
      "p.cpf_exempt",
      "p.is_veteran",
      "epp.current_status as payment_status",
      "epp.active_payment_id",
    ])
    .where("ep.event_id", "=", eventId)
    .where("ep.id", "in", ids)
    .execute()

  const people = rows.map((row) => ({
    row,
    person: { id: row.id, name: row.social_name || row.full_name || "" },
    reason: bulkPaymentSkipReason({
      ...row,
      payment_status: row.payment_status ?? null,
      active_payment_id: row.active_payment_id ?? null,
    }),
  }))

  const eligible = people.filter(({ reason }) => reason === null)
  if (eligible.length > BULK_PAYMENT_OFFER_LIMIT) {
    return {
      success: false,
      error: paymentsCopy.bulk.overLimit(BULK_PAYMENT_OFFER_LIMIT),
    }
  }

  const sent: Person[] = []
  const failed: (Person & { message: string })[] = []
  const emailIds: string[] = []

  for (const { person } of eligible) {
    try {
      const opened = await openPaymentOffer({
        eventParticipantId: person.id,
        baseAmount: null,
        createdBy,
        confirmAfterRefund: false,
      })
      if (!opened.created) {
        // The switch went off midway: nothing after this can be sent either.
        failed.push({ ...person, message: paymentsCopy.bulk.errors.disabled })
        continue
      }
      sent.push(person)
      emailIds.push(opened.emailId)
    } catch (error) {
      failed.push({
        ...person,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const skipped = new Map<BulkSkipReason, Person[]>()
  for (const { person, reason } of people) {
    if (reason) skipped.set(reason, [...(skipped.get(reason) ?? []), person])
  }

  return {
    success: true,
    sent,
    skipped: [...skipped].map(([reason, skippedPeople]) => ({
      reason,
      people: skippedPeople,
    })),
    failed,
    delivery: deliverInBackground(emailIds),
  }
}
