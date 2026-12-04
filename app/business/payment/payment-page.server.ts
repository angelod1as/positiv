import { redirect } from "react-router"
import { redirectWithError } from "remix-toast"
import { ACTIVE_PAYMENT_STATUSES } from "~/business/payment/payment-totals.server"
import { paymentProvider } from "~/business/payment/payment-provider.server"
import { isValidCpf } from "~/lib/helpers/cpf"
import {
  buildPaymentOptions,
  type PaymentOption,
} from "~/business/payment/pricing"
import { db } from "~/lib/supabase/db.server"
import { zod } from "~/lib/helpers/zod"
import paths from "~/lib/paths"
import { paymentText } from "./payment-copy.server"

export type PaymentPageData =
  | {
      state: "needs_cpf"
      paymentId: string
      eventTitle: string
      providerName: string
    }
  | {
      state: "ready"
      paymentId: string
      eventTitle: string
      eventEmoji: string | null
      dueAt: string
      baseAmount: number
      options: PaymentOption[]
      chosen: PaymentOption | null
      invoiceUrl: string | null
    }
  | { state: "paid"; eventTitle: string; amount: number; paidAt: string }
  | { state: "closed"; eventTitle: string }

const SETTLED_STATUSES = ["paid", "partially_refunded"]

/**
 * The charge, if it is this person's. Anything else — an id that is not one,
 * a charge that does not exist, somebody else's — ends at the dashboard.
 */
async function findOwnPayment(paymentId: string, profileId: string) {
  // payments.id is a uuid column, so an id that is not one makes Postgres throw
  // rather than answer with no rows. Refused the same way a charge belonging to
  // somebody else is, so a bad link reads as a bad link and not as a crash.
  if (!zod.string().uuid().safeParse(paymentId).success) {
    throw await redirectWithError(
      paths.dash.DASHBOARD,
      await paymentText("notYours"),
    )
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
      "p.amount",
      "p.method",
      "p.installment_count",
      "p.due_at",
      "p.paid_at",
      "p.provider_checkout_url",
      "e.title as event_title",
      "e.emoji as event_emoji",
      "pr.id as profile_id",
      "pr.cpf",
    ])
    .where("p.id", "=", paymentId)
    .executeTakeFirst()

  // The same answer for "does not exist" and "is not yours": the id is a UUID,
  // and telling the two apart would confirm to whoever guessed one that it is
  // real.
  if (!payment || payment.profile_id !== profileId) {
    throw await redirectWithError(
      paths.dash.DASHBOARD,
      await paymentText("notYours"),
    )
  }

  return payment
}

/**
 * What the participant sees when they open the link they were emailed. Four
 * answers, and the page renders exactly one of them.
 */
export async function loadPaymentPage({
  paymentId,
  profileId,
  onlinePaymentsEnabled,
  cardPaymentsEnabled,
}: {
  paymentId: string
  profileId: string
  onlinePaymentsEnabled: boolean
  cardPaymentsEnabled: boolean
}): Promise<PaymentPageData> {
  const payment = await findOwnPayment(paymentId, profileId)

  const eventTitle = payment.event_title ?? ""

  if (SETTLED_STATUSES.includes(payment.status)) {
    return {
      state: "paid",
      eventTitle,
      amount: payment.amount ?? 0,
      paidAt: payment.paid_at ?? "",
    }
  }

  // With the switch off no charge can be created, so no price is quoted.
  if (!(ACTIVE_PAYMENT_STATUSES as readonly string[]).includes(payment.status) || !onlinePaymentsEnabled) {
    return { state: "closed", eventTitle }
  }

  if (!isValidCpf(payment.cpf)) {
    return {
      state: "needs_cpf",
      paymentId: payment.id,
      eventTitle,
      providerName: paymentProvider().name,
    }
  }

  const options = buildPaymentOptions(payment.base_amount, {
    cardEnabled: cardPaymentsEnabled,
    splitInstallments: paymentProvider().splitInstallments,
  })

  return {
    state: "ready",
    paymentId: payment.id,
    eventTitle,
    eventEmoji: payment.event_emoji,
    dueAt: payment.due_at,
    baseAmount: payment.base_amount,
    options,
    chosen: findChosen(options, payment.method, payment.installment_count),
    invoiceUrl: payment.provider_checkout_url,
  }
}

/**
 * The option matching what the participant already picked, so the page comes
 * back with their choice selected rather than falling back to the default.
 */
function findChosen(
  options: PaymentOption[],
  method: string | null,
  installmentCount: number | null,
): PaymentOption | null {
  if (method === "pix") {
    return options.find((option) => option.id === "pix") ?? null
  }
  if (method === "credit_card" && installmentCount) {
    return (
      options.find(
        (option) => option.installmentCount === installmentCount,
      ) ?? null
    )
  }
  return null
}

export type PaymentThanksData =
  | Extract<PaymentPageData, { state: "paid" }>
  | { state: "closed"; eventTitle: string }
  | { state: "waiting"; eventTitle: string }

/**
 * Where the provider sends the participant after they paid. Only whether the
 * money landed: nothing is priced, so nothing here talks to the provider, and
 * switching online payments off does not turn a charge already paid into a
 * closed one.
 */
export async function loadPaymentThanks({
  paymentId,
  profileId,
}: {
  paymentId: string
  profileId: string
}): Promise<PaymentThanksData> {
  const payment = await findOwnPayment(paymentId, profileId)
  const eventTitle = payment.event_title ?? ""

  if (SETTLED_STATUSES.includes(payment.status)) {
    return {
      state: "paid",
      eventTitle,
      amount: payment.amount ?? 0,
      paidAt: payment.paid_at ?? "",
    }
  }

  if (!(ACTIVE_PAYMENT_STATUSES as readonly string[]).includes(payment.status)) {
    return { state: "closed", eventTitle }
  }

  return { state: "waiting", eventTitle }
}

const ACCESS_TOKEN = /^[0-9a-f]{48}$/

/**
 * The payment a link's token names, and whose it is. The token is the whole
 * authorization: whoever holds it may pay, signed in or not. Refused the way
 * the id route refuses a charge that is not yours, so a guess learns nothing.
 */
export async function findPaymentByToken(token: string) {
  const payment = ACCESS_TOKEN.test(token)
    ? await db
        .selectFrom("payments as p")
        .innerJoin("event_participants as ep", "ep.id", "p.event_participant_id")
        .innerJoin("events as e", "e.id", "ep.event_id")
        .innerJoin("profiles as pr", "pr.id", "ep.profile_id")
        .select(["p.id", "pr.id as profile_id", "e.time_event_start"])
        .where("p.access_token", "=", token)
        .executeTakeFirst()
    : undefined

  if (!payment) {
    throw await redirectWithError(
      paths.dash.DASHBOARD,
      await paymentText("notYours"),
    )
  }

  return {
    paymentId: payment.id,
    profileId: payment.profile_id,
    eventStarted:
      payment.time_event_start !== null &&
      new Date(payment.time_event_start) <= new Date(),
  }
}

/**
 * The payment page behind a token link. It only ever offers to pay: a charge
 * already settled, closed, or for an event that has begun reads as closed, and
 * a profile without a CPF goes to the logged-in page, which asks for one.
 */
export async function loadPaymentPageByToken({
  token,
  onlinePaymentsEnabled,
  cardPaymentsEnabled,
}: {
  token: string
  onlinePaymentsEnabled: boolean
  cardPaymentsEnabled: boolean
}): Promise<PaymentPageData> {
  const { paymentId, profileId, eventStarted } = await findPaymentByToken(token)
  const data = await loadPaymentPage({
    paymentId,
    profileId,
    onlinePaymentsEnabled,
    cardPaymentsEnabled,
  })

  if (data.state === "needs_cpf") {
    throw redirect(paths.payment.PAYMENT(paymentId))
  }

  if (data.state === "paid" || eventStarted) {
    return { state: "closed", eventTitle: data.eventTitle }
  }

  return data
}

/** Where the provider sends a payer who came in through a token link. */
export async function loadPaymentThanksByToken({
  token,
}: {
  token: string
}): Promise<PaymentThanksData> {
  const { paymentId, profileId } = await findPaymentByToken(token)
  return loadPaymentThanks({ paymentId, profileId })
}
