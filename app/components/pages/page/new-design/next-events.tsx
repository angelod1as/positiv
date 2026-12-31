import type { PageContent } from "~/business/cms/content.schema"
import { Button } from "~/components/atoms/button/button"
import { Copy } from "~/components/atoms/copy/copy"
import { homepageCopy } from "~/copy/homepage"
import {
  formatDateTime,
  formatDayAndMonth,
} from "~/lib/helpers/format-date-time"
import routes from "~/lib/paths"
import { cn } from "~/lib/utils"
import type { Event } from "~types/database/entities.types"
import { Block } from "./block"

const {
  auth: { LOGIN },
} = routes

const { nextEvents } = homepageCopy

// The date on a piece of the texture. Screen readers skip it: the schedule
// beside it says the same date in full. The texture is drawn as the Malha
// mock draws it, its own colours a touch more saturated and no dark shade, on
// a layer of its own so the filter leaves the date alone.
const DatePiece = ({ start }: { start: string }) => {
  const { day, month } = formatDayAndMonth(start)

  return (
    <div
      aria-hidden
      data-testid="event-date"
      className="relative isolate flex size-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-field text-white"
    >
      <div className="absolute inset-0 -z-10 bg-malha saturate-130 brightness-104" />
      <span className="font-dm text-card-title font-black">{day}</span>
      <span className="text-label font-bold uppercase">{month}</span>
    </div>
  )
}

const EventCard = ({ event }: { event: Event }) => {
  const { date, time: startingTime } = formatDateTime(event.time_event_start)
  const { time: endingTime } = formatDateTime(event.time_event_end)
  const { date: openDate } = formatDateTime(event.time_application_start)
  const isOpen = event.event_status === "Registration Open"

  return (
    <article className="flex flex-col gap-4 rounded-card border-2 border-ink p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
      {event.time_event_start && (
        <DatePiece start={event.time_event_start} />
      )}
      <div className="flex flex-1 flex-col gap-1">
        <h3>
          {event.emoji && <span aria-hidden>{event.emoji} </span>}
          {event.title}
        </h3>
        <p className="text-support text-soft">
          {nextEvents.schedule(date ?? "", startingTime ?? "", endingTime ?? "")}
        </p>
        <p className={cn("text-support", !isOpen && "text-soft")}>
          {isOpen ? (
            <Copy inline>{nextEvents.registrationOpen}</Copy>
          ) : (
            <>
              <Copy inline>{nextEvents.registrationOpensOn}</Copy> {openDate}
            </>
          )}
        </p>
      </div>
      {event.is_applied ? (
        <Button variant="outline" to={LOGIN}>
          {nextEvents.alreadyApplied}
        </Button>
      ) : (
        <Button to={LOGIN}>{nextEvents.apply}</Button>
      )}
    </article>
  )
}

type NextEventsProps = {
  content: PageContent["nextEvents"]
  events: Event[]
}

// The Próximos Eventos Section under the new design: one outlined card per
// event, stacked, the date on the texture to the left.
export const NextEvents = ({ content, events }: NextEventsProps) => (
  <Block title={content.title} subtitle={content.subtitle}>
    {events.length === 0 ? (
      <p className="text-soft">
        <Copy inline>{content.comingSoon?.trim() || nextEvents.empty}</Copy>
      </p>
    ) : (
      <>
        <ul className="flex flex-col gap-4">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
        <Button to={LOGIN} variant="outline" className="self-start">
          {nextEvents.learnMore}
        </Button>
      </>
    )}
  </Block>
)
