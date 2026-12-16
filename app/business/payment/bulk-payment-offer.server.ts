import { db } from "~/lib/supabase/db.server"
import { zod } from "~/lib/helpers/zod"
import { paymentsCopy } from "~/copy/payments"
import { isOnlinePaymentsEnabled } from "./online-payments.server"
import { deliverPaymentEmail } from "./payment-email-outbox.server"
import { paymentLogger as logger } from "./payment-logger.server"
import { openPaymentOffer } from "./payment-offer.server"
import {
  BULK_PAYMENT_OFFER_LIMIT,
  BULK_PAYMENT_OFFER_MAX_SELECTION,
  SKIP_ORDER,
  bulkPaymentSkipReason,
  type BulkSkipReason,
} from "./bulk-payment-offer"

type Person = { id: string; name: string }

const UUID = zod.string().uuid()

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
 * failed send stays queued, and the sweep retries it. This leans on the
 * server being a long-lived Node process, as it is on Coolify: on a runtime
 * that stops at the response, the sweep would send them, minutes later.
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
  const unique = [...new Set(eventParticipantIds)]

  if (unique.length > BULK_PAYMENT_OFFER_MAX_SELECTION) {
    return { success: false, error: paymentsCopy.bulk.errors.selectionTooLarge }
  }

  // A malformed id would make Postgres refuse the whole query; it is reported
  // as not found with the rest instead.
  const ids = unique.filter((id) => UUID.safeParse(id).success)

  if (unique.length === 0) {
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

  // An empty IN list is not SQL; with no valid id there is nothing to read.
  const rows =
    ids.length === 0
      ? []
      : await db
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
  const skipped = new Map<BulkSkipReason, Person[]>()
  const skip = (reason: BulkSkipReason, person: Person) =>
    skipped.set(reason, [...(skipped.get(reason) ?? []), person])

  for (const { person, reason } of people) {
    if (reason) skip(reason, person)
  }

  // A stale selection -- someone removed in another tab -- or an id from
  // another event: nothing is done for them, and the admin is told so.
  const found = new Set(rows.map((row) => row.id))
  for (const id of unique) {
    if (!found.has(id)) {
      failed.push({
        id,
        name: paymentsCopy.bulk.unknownPerson,
        message: paymentsCopy.errors.participantNotFound,
      })
    }
  }

  const knownMessages = new Set<unknown>(Object.values(paymentsCopy.errors))

  for (const [index, { person }] of eligible.entries()) {
    try {
      const opened = await openPaymentOffer(
        {
          eventParticipantId: person.id,
          baseAmount: null,
          createdBy,
          confirmAfterRefund: false,
        },
        { keepOpenLink: true },
      )
      if (!opened.created) {
        if (opened.reason === "open_link") {
          skip("open_link", person)
          continue
        }
        // The switch went off midway: nothing after this can be sent either.
        for (const { person: rest } of eligible.slice(index)) {
          failed.push({ ...rest, message: paymentsCopy.bulk.errors.disabled })
        }
        break
      }
      sent.push(person)
      emailIds.push(opened.emailId)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      // The guards' own sentences are written for the admin; anything else is
      // the database or a driver talking, and goes to the log instead.
      if (!knownMessages.has(message)) {
        logger.error("A bulk payment offer failed", {
          eventParticipantId: person.id,
          error: message,
        })
      }
      failed.push({
        ...person,
        message: knownMessages.has(message)
          ? message
          : paymentsCopy.errors.generic,
      })
    }
  }

  return {
    success: true,
    sent,
    skipped: SKIP_ORDER.flatMap((reason) => {
      const skippedPeople = skipped.get(reason)
      return skippedPeople ? [{ reason, people: skippedPeople }] : []
    }),
    failed,
    delivery: deliverInBackground(emailIds),
  }
}
