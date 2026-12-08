import { type FC } from "react"
import type { Demographics } from "~/business/reporting/demographics/demographics"
import { adminEventsCopy } from "~/copy/admin/events"
import type { EventStatus } from "~types/database/entities.types"
import { DemographicsData } from "./demographics"

type EventAudienceProps = {
  eventId: string
  eventStatus: EventStatus
  demographics: Demographics | null
}

// The audience is counted only once an event is completed. A completed event
// with nothing counted yet still shows the block: its button makes the count.
export const EventAudience: FC<EventAudienceProps> = ({
  eventId,
  eventStatus,
  demographics,
}) => {
  if (eventStatus !== "Completed") {
    return (
      <p className="text-muted-foreground">
        {adminEventsCopy.viewEvent.audienceAfterCompleted}
      </p>
    )
  }

  return <DemographicsData demographics={demographics} eventId={eventId} />
}
