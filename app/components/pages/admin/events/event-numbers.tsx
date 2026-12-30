import { type FC } from "react"
import { adminEventsCopy } from "~/copy/admin/events"

const numbersCopy = adminEventsCopy.viewEvent.numbers

type EventNumbersProps = {
  applications: number
  acceptedInProcess: number
  // Applications marked as did not respond, in any status (WEB-178).
  didNotRespond: number
  // Null for someone who cannot see payments: a count of paid people is
  // payment data too.
  paid: number | null
  capacity: number | null
}

export const EventNumbers: FC<EventNumbersProps> = ({
  applications,
  acceptedInProcess,
  didNotRespond,
  paid,
  capacity,
}) => {
  const numbers: { label: string; value: number | string; detail?: string }[] = [
    { label: numbersCopy.applications, value: applications },
    { label: numbersCopy.acceptedInProcess, value: acceptedInProcess },
    {
      label: numbersCopy.didNotRespond,
      value: didNotRespond,
      // A share of nothing says nothing: no applications, no percentage.
      detail:
        applications > 0
          ? numbersCopy.didNotRespondShare(
              Math.round((didNotRespond / applications) * 100),
            )
          : undefined,
    },
    ...(paid === null ? [] : [{ label: numbersCopy.paid, value: paid }]),
    {
      label: numbersCopy.capacity,
      value: capacity ?? numbersCopy.noCapacity,
    },
  ]

  return (
    <ul
      aria-label={numbersCopy.label}
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-4"
    >
      {numbers.map(({ label, value, detail }) => (
        <li
          key={label}
          className="flex flex-col rounded-xl border border-border px-4 py-3 sm:min-w-36"
        >
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-2xl font-bold tabular-nums">{value}</span>
          {detail && (
            <span className="text-xs text-muted-foreground">{detail}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
