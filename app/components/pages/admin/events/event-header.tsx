import { type FC, type ReactNode } from "react"
import { formatDateTime } from "~/lib/helpers/format-date-time"

type EventHeaderProps = {
  event: {
    title: string | null
    emoji: string | null
    time_event_start: string | null
  }
  children?: ReactNode
}

// The top of the event page: what the event is, and what can be done to it.
export const EventHeader: FC<EventHeaderProps> = ({ event, children }) => {
  const { title, emoji, time_event_start } = event
  const date = formatDateTime(time_event_start, "long").full

  return (
    <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h1 className="m-0">
          {emoji} {title}
        </h1>
        {date && <p className="m-0 text-muted-foreground">{date}</p>}
      </div>
      {children && (
        <div className="flex w-full flex-col gap-3 lg:w-[31rem] lg:shrink-0">
          {children}
        </div>
      )}
    </header>
  )
}
