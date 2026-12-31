import { type FC } from "react"
import { adminEventsCopy } from "~/copy/admin/events"

const numbersCopy = adminEventsCopy.viewEvent.numbers

type EventNumbersProps = {
  applications: number
  acceptedInProcess: number
  // Applications marked as did not respond, in any status (WEB-178).
  didNotRespond: number
  // The accepted who are in: paid, or on a staff or social spot. Null for
  // someone who cannot see payments: a count of paid people is payment data
  // too.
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
  // A share of nothing says nothing: no applications, no percentage.
  const shareOfApplications = (count: number) =>
    applications > 0
      ? numbersCopy.applicationsShare(Math.round((count / applications) * 100))
      : undefined

  // Paid against the accepted (WEB-187): the share reaches 100% once
  // everyone accepted is in, so it shows how much payment is still missing.
  const shareOfAccepted = (count: number) =>
    acceptedInProcess > 0
      ? numbersCopy.acceptedShare(Math.round((count / acceptedInProcess) * 100))
      : undefined

  const numbers: { label: string; value: number | string; detail?: string }[] = [
    { label: numbersCopy.applications, value: applications },
    {
      label: numbersCopy.acceptedInProcess,
      value: acceptedInProcess,
      detail: shareOfApplications(acceptedInProcess),
    },
    {
      label: numbersCopy.didNotRespond,
      value: didNotRespond,
      detail: shareOfApplications(didNotRespond),
    },
    ...(paid === null
      ? []
      : [
          {
            label: numbersCopy.paid,
            value: paid,
            detail: shareOfAccepted(paid),
          },
        ]),
    {
      label: numbersCopy.capacity,
      value: capacity ?? numbersCopy.noCapacity,
      // Paid people against the capacity; needs payment access and a capacity.
      detail:
        capacity && paid !== null
          ? numbersCopy.capacityShare(Math.round((paid / capacity) * 100))
          : undefined,
    },
  ]

  return (
    <ul
      aria-label={numbersCopy.label}
      className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]"
    >
      {numbers.map(({ label, value, detail }) => (
        <li
          key={label}
          className="flex flex-col rounded-xl border border-border px-4 py-3 max-lg:last:odd:col-span-2"
        >
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-2xl font-bold tabular-nums">{value}</span>
          <span className="min-h-4 text-xs text-muted-foreground">{detail}</span>
        </li>
      ))}
    </ul>
  )
}
