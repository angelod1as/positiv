import type {
  EventParticipant,
  ParticipantPaymentTotals,
  Profile,
} from "~types/database/entities.types"

/**
 * The most people one press of "Enviar dados de pagamento" reaches. Each one
 * is a transaction made before the admin gets an answer, so the cap keeps that
 * wait to seconds; an event rarely approves more than a few dozen at once.
 */
export const BULK_PAYMENT_OFFER_LIMIT = 100

/**
 * The most ticked rows the server reads at all, skipped ones included. Above
 * any event's size: past it the request is not a real selection.
 */
export const BULK_PAYMENT_OFFER_MAX_SELECTION = 1000

export type BulkSkipReason =
  | "paid"
  | "refunded"
  | "open_link"
  | "withdrew"
  | "not_approved"
  | "special_spot"
  | "cpf_exempt"

export type BulkPaymentRow = Pick<
  Profile,
  "full_name" | "social_name" | "approved_to_attend" | "cpf_exempt" | "is_veteran"
> &
  Pick<
    EventParticipant,
    "id" | "attendance_status" | "application_status" | "spot_type"
  > &
  Pick<ParticipantPaymentTotals, "payment_status" | "active_payment_id">

const APPROVED: BulkPaymentRow["approved_to_attend"][] = [
  "approved",
  "approved_with_reservations",
]

/**
 * Why a ticked participant gets no link from the bulk send, or null when they
 * get one. The bulk send is for a first link at the event's price: anyone who
 * needs a typed amount, a confirmation or a hand-taken payment goes through
 * the individual payment modal instead. The money reasons come first, being
 * the ones an admin would least expect to see overridden.
 */
export function bulkPaymentSkipReason(row: BulkPaymentRow): BulkSkipReason | null {
  if (row.payment_status === "paid") return "paid"
  if (
    row.payment_status === "refunded" ||
    row.payment_status === "partially_refunded"
  ) {
    return "refunded"
  }
  if (row.active_payment_id) return "open_link"
  if (row.attendance_status === "withdrew") return "withdrew"
  if (!APPROVED.includes(row.approved_to_attend)) return "not_approved"
  if (row.spot_type !== "regular") return "special_spot"
  if (row.cpf_exempt) return "cpf_exempt"
  return null
}

/**
 * The order skipped groups are listed in, in the dialog and the outcome. It is
 * not the order bulkPaymentSkipReason checks in: that one picks the strongest
 * reason for one person, this one reads well as a list, the people the admin
 * is likely to have ticked by mistake first and the money cases last.
 */
export const SKIP_ORDER: BulkSkipReason[] = [
  "not_approved",
  "withdrew",
  "special_spot",
  "cpf_exempt",
  "open_link",
  "paid",
  "refunded",
]

/** What the confirmation modal tells the admin before anything is sent. */
export function summarizeBulkPaymentOffer<Row extends BulkPaymentRow>(
  rows: Row[],
) {
  const eligible: Row[] = []
  const skippedByReason = new Map<BulkSkipReason, Row[]>()

  for (const row of rows) {
    const reason = bulkPaymentSkipReason(row)
    if (reason === null) {
      eligible.push(row)
    } else {
      skippedByReason.set(reason, [...(skippedByReason.get(reason) ?? []), row])
    }
  }

  const byApplicationStatus: Partial<Record<Row["application_status"], number>> =
    {}
  for (const row of eligible) {
    const status: Row["application_status"] = row.application_status
    byApplicationStatus[status] = (byApplicationStatus[status] ?? 0) + 1
  }

  const veterans = eligible.filter((row) => row.is_veteran).length

  return {
    eligible,
    skipped: SKIP_ORDER.flatMap((reason) => {
      const skippedRows = skippedByReason.get(reason)
      return skippedRows ? [{ reason, rows: skippedRows }] : []
    }),
    byApplicationStatus,
    rookies: eligible.length - veterans,
    veterans,
    overLimit: eligible.length > BULK_PAYMENT_OFFER_LIMIT,
  }
}
