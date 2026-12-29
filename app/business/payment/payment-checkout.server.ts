import { applySchema } from "composable-functions"
import { sql } from "kysely"
import type { z } from "zod"
import { paymentsCopy } from "~/copy/payments"
import { db } from "~/lib/supabase/db.server"
import { appOrigin } from "~/lib/helpers/app-origin"
import { isProd } from "~/lib/env/is-prod.server"
import { zod } from "~/lib/helpers/zod"
import { paymentLogger as logger } from "./payment-logger.server"
import paths from "~/lib/paths"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { isOnlinePaymentsEnabled } from "./online-payments.server"
import { paymentProvider } from "./payment-provider.server"
import { ACTIVE_PAYMENT_STATUSES } from "./payment-totals.server"
import { isValidCpf } from "~/lib/helpers/cpf"
import { isUniqueViolation } from "~/lib/helpers/is-unique-violation"
import { buildPaymentOptions, findPaymentOption } from "./pricing"
import {
  logPaymentProviderFailure,
  paymentAlertContext,
} from "./payment-alert.server"
import { paymentText } from "./payment-copy.server"

type PaymentAlert = () => { paymentId: string } & Record<string, unknown>

export const pickOptionSchema = zod.object({
  paymentId: zod.string().uuid(),
  profileId: zod.string().uuid(),
  optionId: zod.string(),
})

/**
 * One provider customer per person, reused across events, so a charge never
 * leaves another customer behind for the same person.
 */
async function ensureProviderCustomer(
  profile: {
    id: string
    provider_customer_id: string | null
    full_name: string | null
    social_name: string | null
    email: string | null
    cpf: string | null
    phone: number | null
    phone_is_international: boolean
  },
  alert: PaymentAlert,
): Promise<string> {
  if (profile.provider_customer_id) return profile.provider_customer_id

  const customerId = await paymentProvider()
    .findOrCreateCustomer({
      profileId: profile.id,
      name: profile.full_name || profile.social_name || profile.email || "",
      cpf: profile.cpf ?? "",
      email: profile.email ?? "",
      phone:
        profile.phone && !profile.phone_is_international
          ? String(profile.phone)
          : undefined,
    })
    .catch((error: unknown) => {
      logPaymentProviderFailure(
        "Could not find or create the customer at the payment provider",
        alert(),
        error,
      )
      throw error
    })

  // Written only while the column is still empty, for the same reason the
  // charge below is: two picks racing both find nothing and both create a
  // customer, and an unconditional write would let the row and the profile end
  // up naming different ones.
  const written = await db
    .updateTable("profiles")
    .set({ provider_customer_id: customerId })
    .where("id", "=", profile.id)
    .where("provider_customer_id", "is", null)
    .returning("provider_customer_id")
    .executeTakeFirst()
    .catch(async (error: unknown) => {
      // The customer the provider holds for this CPF is already another profile's --
      // one that carried the CPF before. Which of them it belongs to is a
      // question for a person, and charging either on a guess is worse.
      if (isUniqueViolation(error, "profiles_provider_customer_id")) {
        throw new Error(await paymentText("customerTaken"))
      }
      throw error
    })

  if (written?.provider_customer_id) return written.provider_customer_id

  // Another pick got there first. Its customer is the one every charge must
  // name, so the one created here is abandoned at the provider: it holds no
  // money and is attached to no charge.
  const winner = await db
    .selectFrom("profiles")
    .select("provider_customer_id")
    .where("id", "=", profile.id)
    .executeTakeFirst()

  return winner?.provider_customer_id ?? customerId
}

/**
 * The participant picks how to pay, and only then does a charge exist at the
 * provider.
 * The price is frozen on the row here: switching card payments later leaves a
 * charge already created at the figure it was created at.
 */
async function pick(values: z.infer<typeof pickOptionSchema>) {
  if (!(await isOnlinePaymentsEnabled())) {
    throw new Error(await paymentText("chargeClosed"))
  }

  const payment = await db
    .selectFrom("payments as p")
    .innerJoin("event_participants as ep", "ep.id", "p.event_participant_id")
    .innerJoin("events as e", "e.id", "ep.event_id")
    .innerJoin("profiles as pr", "pr.id", "ep.profile_id")
    .select([
      "p.id",
      "p.status",
      "p.base_amount",
      "p.due_at",
      "p.method",
      "p.installment_count",
      "p.provider_charge_id",
      "p.provider_plan_id",
      "p.provider_checkout_url",
      "p.amount",
      "p.access_token",
      "ep.id as event_participant_id",
      "e.id as event_id",
      "e.title as event_title",
      "pr.id as profile_id",
      "pr.provider_customer_id",
      "pr.full_name",
      "pr.social_name",
      "pr.email",
      "pr.cpf",
      "pr.phone",
      "pr.phone_is_international",
    ])
    .where("p.id", "=", values.paymentId)
    .executeTakeFirst()

  if (!payment || payment.profile_id !== values.profileId) {
    throw new Error(await paymentText("notYours"))
  }

  if (!(ACTIVE_PAYMENT_STATUSES as readonly string[]).includes(payment.status)) {
    throw new Error(await paymentText("chargeClosed"))
  }

  // The page gates on this before it offers an option, but the action is
  // reachable on its own. Refused here with the sentence the gate uses, rather
  // than as whatever the provider answers to a customer it will not accept.
  if (!isValidCpf(payment.cpf)) {
    throw new Error(paymentsCopy.errors.invalidCpf)
  }

  const option = findPaymentOption(
    buildPaymentOptions(payment.base_amount, {
      cardEnabled: await isCardPaymentsEnabled(),
      splitInstallments: paymentProvider().splitInstallments,
    }),
    values.optionId,
  )
  if (!option) {
    throw new Error(await paymentText("unknownOption"))
  }

  // The same option, with a charge already created for it: hand back the
  // invoice rather than opening a second one because somebody double-clicked.
  const sameOption =
    payment.method === option.method &&
    payment.installment_count === option.installmentCount
  if (sameOption && payment.provider_checkout_url) {
    return { invoiceUrl: payment.provider_checkout_url }
  }

  const alertRow = {
    paymentId: payment.id,
    profileId: payment.profile_id,
    eventId: payment.event_id,
    eventTitle: payment.event_title,
    status: payment.status,
    method: payment.method,
    installmentCount: payment.installment_count,
    amount: payment.amount,
    dueAt: payment.due_at,
    providerChargeId: payment.provider_charge_id,
    providerCustomerId: payment.provider_customer_id,
  }
  // Built only once something has failed, and never allowed to throw: a
  // diagnostic must never be what stops a checkout, nor what replaces the
  // provider's error on its way to the participant.
  const alertFor = (customerId?: string) => {
    try {
      return paymentAlertContext(alertRow, {
        method: option.method,
        installmentCount: option.installmentCount,
        amount: option.total,
        customerId,
      })
    } catch {
      return { paymentId: payment.id }
    }
  }

  const customerId = await ensureProviderCustomer(
    {
      id: payment.profile_id,
      provider_customer_id: payment.provider_customer_id,
      full_name: payment.full_name,
      social_name: payment.social_name,
      email: payment.email,
      cpf: payment.cpf,
      phone: payment.phone,
      phone_is_international: payment.phone_is_international,
    },
    () => alertFor(),
  )
  const alert = () => alertFor(customerId)
  const trace = {
    paymentId: payment.id,
    eventParticipantId: payment.event_participant_id,
  }

  // The provider refuses a callback whose domain does not match the commercial
  // data on the account, and fails the whole charge rather than just dropping
  // the redirect. Only production has a domain that matches, so everywhere
  // else sends none and the participant stays on the provider's page when they
  // are done.
  const origin = isProd() ? appOrigin(null) : ""
  const successUrl = origin
    ? `${origin}${paths.payment.PAYMENT_TOKEN_THANKS(payment.access_token)}`
    : null

  const charge = await paymentProvider()
    .createCharge({
      customerId,
      method: option.method,
      amount: option.total,
      installmentCount: option.installmentCount,
      dueDate: new Date(payment.due_at),
      description: paymentsCopy.chargeDescription(payment.event_title ?? ""),
      reference: payment.id,
      successUrl,
    })
    .catch((error: unknown) => {
      logPaymentProviderFailure(
        "Could not create the charge at the payment provider",
        alert(),
        error,
      )
      throw error
    })

  // Before the row is touched: a charge with no invoice is one the participant
  // cannot reach, and recording it would leave money able to arrive against a
  // link nobody has. Deleted here rather than left for the next pick to tidy.
  if (!charge.checkoutUrl) {
    await deleteOrphanCharge(alert, trace, charge)
    throw new Error(paymentsCopy.errors.noInvoiceUrl(paymentProvider().name))
  }

  const updated = await db
    .updateTable("payments")
    .set({
      status: "awaiting_payment",
      method: option.method,
      installment_count: option.installmentCount,
      amount: option.total,
      provider_customer_id: customerId,
      provider_charge_id: charge.chargeId,
      provider_plan_id: charge.planId,
      provider_checkout_url: charge.checkoutUrl,
      provider_dashboard_ref: charge.dashboardRef,
    })
    .where("id", "=", payment.id)
    .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
    // Compare-and-swap on the charge this call decided against. Without it two
    // picks racing both match -- awaiting_payment is itself an open status --
    // and the loser's charge stays live at the provider with the row no longer
    // naming it. A row lock would close the race too, but it would be held
    // across the provider call above; see the note in payment-offer.server.ts.
    .where(
      sql<boolean>`provider_charge_id IS NOT DISTINCT FROM ${payment.provider_charge_id}`,
    )
    .returning("id")
    .executeTakeFirst()

  if (!updated) {
    // Either the row closed under us — an admin cancelled it, the cron expired
    // it — or another pick got there first. Either way the charge just created
    // is one nobody can reach through the app and nothing would ever mark paid,
    // so it must not survive.
    await deleteOrphanCharge(alert, trace, charge)

    const winner = await readChargeAfterRace(payment.id)
    // Losing to the same option is a double click, not a decision. The invoice
    // handed back is the one the row actually names, so both tabs land on the
    // charge that is being tracked.
    if (
      winner?.provider_checkout_url &&
      winner.method === option.method &&
      winner.installment_count === option.installmentCount
    ) {
      return { invoiceUrl: winner.provider_checkout_url }
    }

    throw new Error(await paymentText("chargeClosed"))
  }

  logger.info("Payment charge created at the provider", {
    ...trace,
    step: "charge_created",
    chargeId: charge.chargeId,
    planId: charge.planId,
    method: option.method,
    installmentCount: option.installmentCount,
    fromStatus: payment.status,
    toStatus: "awaiting_payment",
    previousChargeId: payment.provider_charge_id,
    previousPlanId: payment.provider_plan_id,
  })

  // Only now the replaced one, if the participant changed their mind. Deleting
  // it earlier would leave them with nothing to pay had the new charge failed.
  // A card plan goes whole: its first charge alone would leave the later
  // installments live, each still carrying this row's id (WEB-176).
  if (payment.provider_charge_id && payment.provider_charge_id !== charge.chargeId) {
    await deleteOrphanCharge(alert, trace, {
      chargeId: payment.provider_charge_id,
      planId: payment.provider_plan_id,
    })
  }

  return { invoiceUrl: charge.checkoutUrl }
}

// Everything above can fail at the provider, and what reaches the participant
// is a sentence, not an HTTP status or "fetch failed". The detail is in the log
// already, written where the payment's context was at hand.
export const pickOption = applySchema(pickOptionSchema)(async (values) => {
  try {
    return await pick(values)
  } catch (error) {
    throw new Error(paymentProvider().errorMessage(error, "checkout"))
  }
})

/**
 * The row as it stands after losing a race, so a double click can be handed the
 * invoice that won rather than an error about a charge that is in fact open.
 */
function readChargeAfterRace(paymentId: string) {
  return db
    .selectFrom("payments")
    .select(["method", "installment_count", "provider_checkout_url"])
    .where("id", "=", paymentId)
    .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
    .executeTakeFirst()
}

/**
 * A charge the row no longer points at. A refusal is not always an error, so
 * the return value is the only place it shows.
 */
async function deleteOrphanCharge(
  alert: PaymentAlert,
  trace: { paymentId: string; eventParticipantId: string },
  { chargeId, planId }: { chargeId: string; planId: string | null },
) {
  try {
    const deleted = await paymentProvider().cancelCharge({ chargeId, planId })
    if (!deleted) {
      logger.error("The payment provider refused to delete the charge", {
        ...alert(),
        chargeId,
        planId,
      })
      return
    }
    logger.info("Payment charge deleted at the provider", {
      ...trace,
      step: "charge_deleted",
      chargeId,
      planId,
    })
  } catch (error) {
    logPaymentProviderFailure(
      "Could not delete the charge at the payment provider",
      { ...alert(), chargeId, planId },
      error,
    )
  }
}
