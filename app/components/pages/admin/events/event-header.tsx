import { type FC, type ReactNode } from "react"
import { adminEventsCopy } from "~/copy/admin/events"
import { formatCurrency } from "~/lib/helpers/format-currency"
import { formatDateTime } from "~/lib/helpers/format-date-time"

type EventHeaderProps = {
  event: {
    title: string | null
    emoji: string | null
    time_event_start: string | null
    location: string | null
    ticket_price: number | null
  }
  children?: ReactNode
}

// The top of the event page: what the event is, and what can be done to it.
export const EventHeader: FC<EventHeaderProps> = ({ event, children }) => {
  const { title, emoji, time_event_start, location, ticket_price } = event

  const facts = [
    formatDateTime(time_event_start, "long").full,
    location,
    ticket_price ? formatCurrency(ticket_price) : null,
  ].filter((fact): fact is string => Boolean(fact))

  return (
    <header className="flex flex-wrap items-start justify-between gap-6 border-b border-border pb-5">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0">
          {emoji} {title}
        </h1>
        <ul
          aria-label={adminEventsCopy.viewEvent.factsLabel}
          className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground [&>li+li]:before:mr-3 [&>li+li]:before:content-['·']"
        >
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
      {children && (
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          {children}
        </div>
      )}
    </header>
  )
}
