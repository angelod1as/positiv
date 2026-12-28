import type { ComponentProps, FC, ReactNode } from "react"
import { DataPair } from "~/components/atoms/data-pair/data-pair"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"

import { EventStatusBadge } from "~/components/atoms/badges/badges"
import { Badge } from "~/components/ui/badge"
import { EventPrice } from "~/components/molecules/event-price/event-price"
import { eventCardCopy } from "~/copy/events"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { generateGoogleCalendarLink } from "~/lib/helpers/generate-google-calendar-link"
import type { Event } from "~types/database/entities.types"
import { EventCardFooter } from "./event-card-footer"

type EventCardProps = {
  event: Event
  "data-testid": string
  isAdmin?: boolean
  directApply?: boolean
  appliesAsStaff?: boolean
  cardPaymentsEnabled?: boolean
  text?: ComponentProps<typeof EventCardFooter>["text"]
  /** Extra content under the status, such as the admin dashboard's numbers. */
  children?: ReactNode
}
export const EventCard: FC<EventCardProps> = ({
  event,
  "data-testid": dataTestId,
  isAdmin,
  directApply,
  appliesAsStaff,
  cardPaymentsEnabled,
  text,
  children,
}) => {
  const googleLink = generateGoogleCalendarLink(event)

  const {
    emoji,
    event_status,
    id,
    location,
    time_event_start,
    ticket_price,
    title,
    is_applied,
    is_invited,
    active_payment_id,
    has_paid,
  } = event

  return (
    // `data-stretched-link` is set by the footer's STRETCH_OVER_CARD.
    <Card
      className="relative flex flex-col flex-1 transition-shadow has-[a[data-stretched-link]:hover]:shadow-md has-[a[data-stretched-link]:focus-visible]:ring-[3px] has-[a[data-stretched-link]:focus-visible]:ring-ring/50"
      data-testid={dataTestId}
    >
      <CardHeader>
        <CardTitle>
          <div className="flex gap-2">
            <div>
              <div className="text-6xl">{emoji}</div>
            </div>
            <div>
              <p className="font-bold text-muted-foreground">
                {formatDateTime(time_event_start).full}
              </p>
              <h3>{title}</h3>
            </div>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="grow">
        <div className="flex flex-col gap-4">
          <div>
            {ticket_price && (
              <EventPrice
                base={ticket_price}
                cardPaymentsEnabled={cardPaymentsEnabled}
              />
            )}
            {location && <DataPair pair={["Local", location]} />}
            <div className="flex flex-wrap gap-2 mt-2">
              <EventStatusBadge event_status={event_status} />
              {is_applied && has_paid && (
                <Badge variant="outline">{eventCardCopy.payment.paid}</Badge>
              )}
              {is_applied && !has_paid && active_payment_id && (
                <Badge variant="outline">{eventCardCopy.payment.pending}</Badge>
              )}
            </div>
          </div>
          {children}
        </div>
      </CardContent>
      <CardFooter>
        <EventCardFooter
          eventId={id}
          event_status={event_status}
          googleLink={googleLink}
          is_applied={is_applied}
          is_invited={is_invited}
          active_payment_id={active_payment_id}
          has_paid={has_paid}
          eventTitle={title}
          dataTestId={undefined}
          isAdmin={isAdmin}
          directApply={directApply}
          appliesAsStaff={appliesAsStaff}
          text={text}
        />
      </CardFooter>
    </Card>
  )
}
