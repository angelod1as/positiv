import { useEffect, useRef, useState, type FC } from "react"
import { useFetcher } from "react-router"
import {
  BULK_PAYMENT_OFFER_LIMIT,
  summarizeBulkPaymentOffer,
  type BulkPaymentRow,
  type BulkSkipReason,
} from "~/business/payment/bulk-payment-offer"
import { Button } from "~/components/atoms/button/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog"
import { paymentsCopy } from "~/copy/payments"
import { participantApplicationStatusPropMap } from "~/lib/helpers/propMaps"

const copy = paymentsCopy.bulk

const BULK_PAYMENT_OFFER_INTENT = "payment-offer-bulk"

type Person = { id: string; name: string }

type BulkAnswer =
  | {
      success: true
      intent: typeof BULK_PAYMENT_OFFER_INTENT
      bulk: {
        sent: Person[]
        skipped: { reason: BulkSkipReason; people: Person[] }[]
        failed: (Person & { message: string })[]
      }
    }
  | {
      success: false
      intent: string
      errors?: { message: string }[]
    }

type BulkPaymentOfferProps = {
  /** The ticked rows of the applications table. */
  rows: BulkPaymentRow[]
  /** Set when the event cannot take a bulk send at all, say a missing price. */
  disabledReason: string | null
  /** Called once the charges are made, so the table can clear its selection. */
  onSent: () => void
}

const nameOf = (row: BulkPaymentRow) => row.social_name || row.full_name || ""

const SkippedGroups: FC<{
  groups: { reason: BulkSkipReason; people: Person[] }[]
}> = ({ groups }) => {
  const total = groups.reduce((sum, group) => sum + group.people.length, 0)
  if (total === 0) return null

  return (
    <div className="space-y-1">
      <p className="font-medium">{copy.skippedLabel(total)}</p>
      {groups.map(({ reason, people }) => (
        <details key={reason} className="ml-2">
          <summary className="cursor-pointer">
            {copy.skippedGroup(people.length, copy.skippedReason[reason])}
          </summary>
          <ul className="ml-6 list-disc">
            {people.map((person) => (
              <li key={person.id}>{person.name}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}

/**
 * "Enviar dados de pagamento" for the rows ticked in the applications table:
 * a confirmation that says who receives and who does not, then the outcome.
 */
export const BulkPaymentOffer: FC<BulkPaymentOfferProps> = ({
  rows,
  disabledReason,
  onSent,
}) => {
  const fetcher = useFetcher<BulkAnswer>()
  const [open, setOpen] = useState(false)
  // Set by this dialog's own send, so an answer left from an earlier one is
  // never shown as the outcome of the next.
  const [awaitingAnswer, setAwaitingAnswer] = useState(false)
  const [answer, setAnswer] = useState<BulkAnswer | null>(null)
  const onSentRef = useRef(onSent)
  onSentRef.current = onSent

  const submitting = fetcher.state !== "idle"

  useEffect(() => {
    if (!awaitingAnswer || submitting || !fetcher.data) return
    if (fetcher.data.intent !== BULK_PAYMENT_OFFER_INTENT) return

    setAwaitingAnswer(false)
    setAnswer(fetcher.data)
    if (fetcher.data.success) onSentRef.current()
  }, [awaitingAnswer, submitting, fetcher.data])

  if (rows.length === 0 && !open) return null

  const summary = summarizeBulkPaymentOffer(rows)
  const eligibleCount = summary.eligible.length

  const send = () => {
    const body = new FormData()
    body.set("intent", BULK_PAYMENT_OFFER_INTENT)
    for (const row of rows) body.append("eventParticipantIds", row.id)
    setAnswer(null)
    setAwaitingAnswer(true)
    fetcher.submit(body, { method: "post" })
  }

  const changeOpen = (next: boolean) => {
    if (!next) setAnswer(null)
    setOpen(next)
  }

  const outcome = answer?.success ? answer.bulk : null
  const refusal =
    answer && !answer.success
      ? (answer.errors?.[0]?.message ?? paymentsCopy.errors.generic)
      : null

  return (
    <>
      {rows.length > 0 && (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            // As tall as the header's text line, so ticking a row does not
            // push the table down.
            className="h-6 px-2 text-xs"
            disabled={disabledReason !== null}
            onClick={() => changeOpen(true)}
          >
            {copy.button(rows.length)}
          </Button>
          {disabledReason && (
            <span className="text-muted-foreground text-sm">
              {disabledReason}
            </span>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {outcome ? (
            <>
              <DialogHeader>
                <DialogTitle>{copy.resultTitle}</DialogTitle>
                <DialogDescription>
                  {copy.resultSent(outcome.sent.length)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-sm">
                {outcome.failed.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-medium text-destructive">
                      {copy.failedLabel(outcome.failed.length)}
                    </p>
                    <ul className="ml-6 list-disc">
                      {outcome.failed.map((person) => (
                        <li key={person.id}>
                          {copy.failedPerson(person.name, person.message)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <SkippedGroups groups={outcome.skipped} />
              </div>

              <DialogFooter>
                <Button onClick={() => changeOpen(false)}>{copy.close}</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{copy.title(eligibleCount)}</DialogTitle>
                <DialogDescription>{copy.description}</DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-sm">
                {eligibleCount === 0 ? (
                  <p>{copy.nobodyEligible}</p>
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="font-medium">{copy.byStatusLabel}</p>
                      <ul className="ml-6 list-disc">
                        {Object.entries(summary.byApplicationStatus).map(
                          ([status, count]) => (
                            <li key={status}>
                              {copy.statusCount(
                                participantApplicationStatusPropMap(
                                  status as BulkPaymentRow["application_status"],
                                ),
                                count ?? 0,
                              )}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                    <p>{copy.rookiesAndVeterans(summary.rookies, summary.veterans)}</p>
                  </>
                )}

                <SkippedGroups
                  groups={summary.skipped.map(({ reason, rows: skipped }) => ({
                    reason,
                    people: skipped.map((row) => ({
                      id: row.id,
                      name: nameOf(row),
                    })),
                  }))}
                />

                {summary.overLimit && (
                  <p className="text-destructive">
                    {copy.overLimit(BULK_PAYMENT_OFFER_LIMIT)}
                  </p>
                )}
                {refusal && <p className="text-destructive">{refusal}</p>}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => changeOpen(false)}>
                  {copy.cancel}
                </Button>
                <Button
                  disabled={
                    submitting || eligibleCount === 0 || summary.overLimit
                  }
                  onClick={send}
                >
                  {submitting ? copy.sending : copy.confirm(eligibleCount)}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
