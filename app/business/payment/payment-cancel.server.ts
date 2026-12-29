import { applySchema } from "composable-functions"
import { paymentsCopy } from "~/copy/payments"
import { db } from "~/lib/supabase/db.server"
import { zod } from "~/lib/helpers/zod"
import { paymentLogger as logger } from "./payment-logger.server"
import {
  logPaymentProviderFailure,
  readPaymentAlertContext,
} from "./payment-alert.server"
import { paymentProvider } from "./payment-provider.server"
import { ACTIVE_PAYMENT_STATUSES } from "./payment-totals.server"

export const cancelPaymentSchema = zod.object({
  paymentId: zod.string().uuid(),
})

/**
 * Calls off a charge nobody has paid. Guarded on the open statuses so a payment
 * confirmed a moment ago cannot be cancelled out from under the money.
 *
 * The provider is told only after the row is ours, and a refusal there is
 * logged rather than raised: the charge is unpaid and will go overdue on their
 * side anyway, and the admin's cancellation is not worth undoing over it.
 */
export const cancelPayment = applySchema(cancelPaymentSchema)(async (values) => {
  const cancelled = await db
    .updateTable("payments")
    .set({ status: "cancelled" })
    .where("id", "=", values.paymentId)
    .where("status", "in", [...ACTIVE_PAYMENT_STATUSES])
    .returning(["id", "provider_charge_id", "provider_plan_id"])
    .executeTakeFirst()

  if (!cancelled) {
    throw new Error(paymentsCopy.errors.notCancellable)
  }

  if (cancelled.provider_charge_id) {
    try {
      // A refusal comes back as false, not as an error. A card plan goes
      // whole, or its later installments stay payable.
      const deleted = await paymentProvider().cancelCharge({
        chargeId: cancelled.provider_charge_id,
        planId: cancelled.provider_plan_id,
      })
      if (!deleted) {
        logger.error("The payment provider refused to delete the cancelled charge", {
          ...(await readPaymentAlertContext(cancelled.id)),
          chargeId: cancelled.provider_charge_id,
        })
      }
    } catch (error) {
      logPaymentProviderFailure(
        "Could not delete the cancelled charge at the payment provider",
        {
          ...(await readPaymentAlertContext(cancelled.id)),
          chargeId: cancelled.provider_charge_id,
        },
        error,
      )
    }
  }

  return { ok: true as const }
})
