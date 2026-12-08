import { type FC } from "react"
import { adminEventsCopy } from "~/copy/admin/events"

const numbersCopy = adminEventsCopy.viewEvent.numbers

type EventNumbersProps = {
  applications: number
  accepted: number
  // Null for someone who cannot see payments: a count of paid people is
  // payment data too.
  paid: number | null
  capacity: number | null
}

export const EventNumbers: FC<EventNumbersProps> = ({
  applications,
  accepted,
  paid,
  capacity,
}) => {
  const numbers: Array<[string, number | string]> = [
    [numbersCopy.applications, applications],
    [numbersCopy.accepted, accepted],
    ...(paid === null ? [] : [[numbersCopy.paid, paid] as [string, number]]),
    [numbersCopy.capacity, capacity ?? numbersCopy.noCapacity],
  ]

  return (
    <ul
      aria-label={numbersCopy.label}
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-4"
    >
      {numbers.map(([label, value]) => (
        <li
          key={label}
          className="flex flex-col rounded-xl border border-border px-4 py-3 sm:min-w-36"
        >
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-2xl font-bold tabular-nums">{value}</span>
        </li>
      ))}
    </ul>
  )
}
