import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
} from "~/business/cms/system-copy"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { EventCardSkeleton } from "../event-card/event-card-skeleton"

type EventListSkeletonProps = {
  text?: Texts<keyof typeof dashboardSystemCopyPage.fields>
}

export const EventListSkeleton = ({
  text = fallbackSystemCopy(dashboardSystemCopyPage),
}: EventListSkeletonProps) => {
  return (
    <div data-testid="event-list-skeleton" aria-busy="true" aria-live="polite">
      <div className="flex flex-col gap-4">
        <h2>
          <SystemCopy inline value={text.appliedHeading} />
        </h2>
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3">
          <EventCardSkeleton />
        </div>
      </div>

      <div className="flex flex-col gap-4 mt-8">
        <h2>
          <SystemCopy inline value={text.availableHeading} />
        </h2>
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3">
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </div>
      </div>
    </div>
  )
}
