import { applySchema } from "composable-functions"
import type { z } from "zod"
import { isOnlinePaymentsEnabled } from "./online-payments.server"
import { paymentsCopy } from "~/copy/payments"
import { db } from "~/lib/supabase/db.server"
import { reaisToCents } from "~/lib/helpers/format-currency"
import { zod } from "~/lib/helpers/zod"
import { paymentLogger as logger } from "./payment-logger.server"
import {
  logPaymentProviderFailure,
  readPaymentAlertContext,
} from "./payment-alert.server"
import { paymentProvider } from "./payment-provider.server"
import { cancelPayment } from "./payment-cancel.server"
import {
  deliverPaymentEmail,
  queuePaymentEmail,
} from "./payment-email-outbox.server"
import { ACTIVE_PAYMENT_STATUSES } from "./payment-totals.server"
import { POST_PAYMENT_STATUSES } from "./post-payment-statuses"

// The floor keeps the provider from ever receiving a dueDate already past.
const OFFER_VALID_DAYS = 7
const MIN_OFFER_DAYS = 3

/**
 * The delivery, with nothing left for it to throw at the admin.
 *
 * Both callers reach this once the charge is committed. A throw here is the
 * database going away mid-delivery, not a send that failed -- those
 * deliverPaymentEmail already handles -- and it must not reach the modal as a
 * failed offer: the admin would open the charge again, which cancels the good
 * one and bills the provider for a second. The queued row keeps the email owed
 * either way, so the sweep sends it regardless of what this answers.
 */
async function deliverQueuedLink(emailId: string): Promise<boolean> {
  try {
    const { sent } = await deliverPaymentEmail(emailId)
    return sent
  } catch (error) {
    logger.error("The payment link was queued, but could not be delivered", {
      paymentEmailId: emailId,
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}

// Money that has come in. A paid participant is never charged again; one whose
// money went back, in whole or in part, can be -- once the admin confirms it.
const SETTLED_PAYMENT_STATUSES = [
  "paid",
  "refunded",
  "partially_refunded",
] as const

export const createPaymentOfferSchema = zod.object({
  eventParticipantId: zod.string().uuid(),
  // The field is free text, so an admin can paste anything into it.
  // reaisToCents answers NaN for what it cannot read, and NaN reaching the
  // guards below would be refused as "must be greater than zero" -- accurate
  // sounding, and not why it failed.
  baseAmount: zod
    .union([zod.string(), zod.number()])
    .nullish()
    .transform((value) =>
      value === null || value === undefined || value === ""
        ? null
        : reaisToCents(value),
    )
    .refine((cents) => cents === null || Number.isFinite(cents), {
      error: paymentsCopy.errors.amountUnreadable,
    }),
  createdBy: zod.string().uuid().nullish(),
  // Form data carries it as the string "true".
  confirmAfterRefund: zod
    .union([zod.boolean(), zod.string()])
    .optional()
    .transform((value) => value === true || value === "true"),
})

async function deleteReplacedCharges(
  replaced: {
    id: string
    provider_charge_id: string | null
    provider_plan_id: string | null
  }[],
) {
  // Outside the transaction on purpose: an HTTP call inside one holds a row
  // lock for as long as the network takes, and a charge the provider refuses
  // to delete must not undo the row the admin just created. The old charge is
  // unpaid either way and will simply go overdue there.
  for (const old of replaced) {
    if (!old.provider_charge_id) continue
    try {
      // A refusal is not always an error, so the return value is the only
      // place it shows. An undeleted charge stays payable
      // through the invoice the participant already has, and PR 11 cannot mark
      // a cancelled row paid -- the money would arrive and go unrecorded.
      // A card plan goes whole, or its later installments stay payable.
      const deleted = await paymentProvider().cancelCharge({
        chargeId: old.provider_charge_id,
        planId: old.provider_plan_id,
      })
      if (!deleted) {
        logger.error("The payment provider refused to delete the replaced charge", {
          ...(await readPaymentAlertContext(old.id)),
          chargeId: old.provider_charge_id,
        })
      }
    } catch (error) {
      logPaymentProviderFailure(
        "Could not delete the replaced charge at the payment provider",
        { ...(await readPaymentAlertContext(old.id)), chargeId: old.provider_charge_id },
        error,
      )
    }
  }
}

/**
 * Opens the charge a participant is asked to pay, and is the only thing that
 * does. It is reached from "Enviar cobrança" and "Reenviar com outro valor" in
 * the payment modal — never from a status change, because a funnel step is a
 * note an admin keeps and an absent-minded grid edit should not delete a live
 * online charge.
 *
 * The database work is one transaction — cancel what was open, insert what
 * replaces it, nudge the funnel — so two admins clicking at once cannot leave
 * two live charges; the partial unique index makes the loser fail. Only after
 * it commits does anything reach the outside world.
 */
export const createPaymentOffer = applySchema(createPaymentOfferSchema)(
  async (values) => {
    const opened = await openPaymentOffer(values)
    if (!opened.created) {
      return { created: false as const, reason: opened.reason }
    }

    return {
      created: true as const,
      paymentId: opened.paymentId,
      emailSent: await deliverQueuedLink(opened.emailId),
    }
  },
)

/**
 * Everything createPaymentOffer does short of delivering the link: the charge
 * is committed and its email queued. The bulk send stops here and leaves the
 * deliveries to run once the admin has their answer.
 */
export async function openPaymentOffer(
  values: z.output<typeof createPaymentOfferSchema>,
  {
    keepOpenLink = false,
  }: {
    /**
     * Leave a participant who already holds an open link alone instead of
     * replacing their charge. Checked under the lock, so a link sent from the
     * individual modal a moment earlier is not cancelled by the bulk send.
     */
    keepOpenLink?: boolean
  } = {},
) {
  const participant = await db
    .selectFrom("event_participants as ep")
    .innerJoin("events as e", "e.id", "ep.event_id")
    .select(["ep.id", "ep.spot_type", "e.ticket_price", "e.time_payment_end"])
    .where("ep.id", "=", values.eventParticipantId)
    .executeTakeFirst()

  if (!participant) {
    throw new Error(paymentsCopy.errors.participantNotFound)
  }

  if (!(await isOnlinePaymentsEnabled())) {
    // No emailSent here on purpose: nothing was created, so there is no
    // charge for the modal to warn about not having announced.
    return { created: false as const, reason: "disabled" as const }
  }

  // A social or staff spot pays what was agreed with that person, so the
  // ticket price is never its default.
  if (values.baseAmount === null && participant.spot_type !== "regular") {
    throw new Error(paymentsCopy.errors.amountRequiredForSpot)
  }

  // Two different failures, and the admin gets to know which. Telling
  // someone who typed a zero that the event has no price is simply false,
  // and the modal shows this sentence verbatim.
  if (values.baseAmount === null && !participant.ticket_price) {
    throw new Error(paymentsCopy.errors.noAmount)
  }

  const baseAmount = values.baseAmount ?? participant.ticket_price
  if (!baseAmount || !Number.isFinite(baseAmount) || baseAmount <= 0) {
    throw new Error(paymentsCopy.errors.amountTooLow)
  }

  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000
  const dueAt = new Date(
    participant.time_payment_end
      ? Math.max(
          new Date(participant.time_payment_end).getTime(),
          now + MIN_OFFER_DAYS * dayMs,
        )
      : now + OFFER_VALID_DAYS * dayMs,
  ).toISOString()

  const opened = await db
    .transaction()
    .execute(async (trx) => {
      // The same lock registerManualPayment takes, for the same reason: a
      // manual payment landing between the settled check and the insert
      // would leave a participant who has just paid holding an open charge
      // and a link in their inbox. Locks only serialise the callers that
      // ask for them, and the unique index does not cover `paid`.
      await trx
        .selectFrom("event_participants")
        .select("id")
        .where("id", "=", values.eventParticipantId)
        .forUpdate()
        .executeTakeFirst()

      // An exempt profile has no CPF, and the provider will not take a
      // customer without one: its payments are taken by hand. Read under a
      // lock, so an exemption granted alongside cannot slip past -- granting
      // checks for an open charge with the profile row locked.
      const profile = await trx
        .selectFrom("profiles")
        .select("cpf_exempt")
        .where(
          "id",
          "=",
          trx
            .selectFrom("event_participants")
            .select("profile_id")
            .where("id", "=", values.eventParticipantId),
        )
        .forShare()
        .executeTakeFirst()

      if (profile?.cpf_exempt) {
        throw new Error(paymentsCopy.errors.cpfExemptManualOnly)
      }

      const settled = await trx
        .selectFrom("payments")
        .select("status")
        .where("event_participant_id", "=", values.eventParticipantId)
        .where("status", "in", [...SETTLED_PAYMENT_STATUSES])
        .execute()

      if (settled.some((row) => row.status === "paid")) {
        throw new Error(paymentsCopy.errors.alreadyPaid)
      }

      if (settled.length && !values.confirmAfterRefund) {
        throw new Error(paymentsCopy.errors.confirmChargeAfterRefund)
      }

      if (keepOpenLink) {
        const open = await trx
          .selectFrom("payments")
          .select("id")
          .where("event_participant_id", "=", values.eventParticipantId)
          .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
          .executeTakeFirst()
        if (open) return null
      }

      const replaced = await trx
        .updateTable("payments")
        .set({ status: "cancelled" })
        .where("event_participant_id", "=", values.eventParticipantId)
        .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
        .returning(["id", "provider_charge_id", "provider_plan_id"])
        .execute()

      const payment = await trx
        .insertInto("payments")
        .values({
          event_participant_id: values.eventParticipantId,
          kind: "online",
          status: "pending",
          base_amount: baseAmount,
          due_at: dueAt,
          created_by: values.createdBy ?? null,
        })
        .returningAll()
        .executeTakeFirstOrThrow()

      // The WHERE is the whole "never backwards" rule.
      await trx
        .updateTable("event_participants")
        .set({ application_status: "sent_payment_data" })
        .where("id", "=", values.eventParticipantId)
        .where("application_status", "not in", [...POST_PAYMENT_STATUSES])
        .execute()

      // Queued with the charge it belongs to: a link that never leaves is
      // then a row the sweep can send, not an effect lost with the request.
      const emailId = await queuePaymentEmail(trx, {
        paymentId: payment.id,
        kind: "link",
      })

      return { replaced, payment, emailId }
    })

  if (!opened) {
    return { created: false as const, reason: "open_link" as const }
  }

  await deleteReplacedCharges(opened.replaced)

  return {
    created: true as const,
    paymentId: opened.payment.id,
    emailId: opened.emailId,
  }
}

export const resendPaymentOfferSchema = zod.object({
  paymentId: zod.string().uuid(),
})

/**
 * The same link again, for the charge that is still open. No new row and no
 * new deadline: the participant is being reminded, not re-charged.
 */
export const resendPaymentOffer = applySchema(resendPaymentOfferSchema)(
  async (values) => {
    // The link email offers options no charge could be created against with
    // the switch off, so this path is gated like the one that opens a charge.
    if (!(await isOnlinePaymentsEnabled())) {
      return { reason: "disabled" }
    }

    const payment = await db
      .selectFrom("payments as pay")
      .innerJoin("event_participants as ep", "ep.id", "pay.event_participant_id")
      .innerJoin("profiles as p", "p.id", "ep.profile_id")
      .select(["pay.id", "pay.status", "p.cpf_exempt"])
      .where("pay.id", "=", values.paymentId)
      .where("pay.status", "in", [...ACTIVE_PAYMENT_STATUSES])
      .executeTakeFirst()

    if (!payment) {
      throw new Error(paymentsCopy.errors.notResendable)
    }

    if (payment.cpf_exempt) {
      throw new Error(paymentsCopy.errors.cpfExemptManualOnly)
    }

    const emailId = await queuePaymentEmail(db, {
      paymentId: payment.id,
      kind: "link",
    })

    return { emailSent: await deliverQueuedLink(emailId) }
  },
)

/**
 * Calls off whatever charge a participant has open, if any. Answers with
 * whether there was one, because the callers -- a withdrawal, for one -- want
 * to go through either way.
 */
export async function cancelActivePayment({
  eventParticipantId,
}: {
  eventParticipantId: string
}): Promise<{ cancelled: boolean }> {
  const active = await db
    .selectFrom("payments")
    .select("id")
    .where("event_participant_id", "=", eventParticipantId)
    .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
    .executeTakeFirst()

  if (!active) return { cancelled: false }

  const result = await cancelPayment({ paymentId: active.id })

  // A charge that changed status between the select and the cancel comes back
  // refused, not raised. Nobody upstream acts on it -- a withdrawal goes
  // through regardless -- but §5.6 exists to guarantee no live charge survives
  // one, so the times it does are worth knowing about.
  if (!result.success) {
    logger.error("A withdrawal left a charge behind", {
      eventParticipantId,
      paymentId: active.id,
      errors: result.errors.map((error) => error.message),
    })
  }

  return { cancelled: result.success }
}
