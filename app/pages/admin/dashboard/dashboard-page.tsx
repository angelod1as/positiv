import { Link } from "react-router"
import { getEventsInProgress } from "~/business/event/event.server"
import { getRecentFeedbacks } from "~/business/feedback/feedback.server"
import { countLikertRespondents } from "~/business/profile/likert-submissions.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { LikertProgress } from "~/components/pages/admin/likert-progress"
import { EventCard } from "~/components/organisms/event-card/event-card"
import { RecentFeedbacksTable } from "~/components/organisms/tables/admin/recent-feedbacks-table"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import { adminDashboardCopy } from "~/copy/admin"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import paths from "~/lib/paths"
import type { Route } from "./+types/dashboard-page"

const {
  admin: { ADMIN_FEEDBACKS },
} = paths

export const handle: AdminHandle = {
  trail: () => adminTrail.section("dashboard"),
}

export function meta({}: Route.MetaArgs) {
  return adminMeta(handle.trail(undefined))
}

export async function loader() {
  const [
    eventsInProgress,
    feedbacksResult,
    cardPaymentsEnabled,
    likertRespondents,
  ] = await Promise.all([
    getEventsInProgress(),
    getRecentFeedbacks(10),
    isCardPaymentsEnabled(),
    countLikertRespondents(),
  ])
  return {
    eventsInProgress,
    recentFeedbacks: feedbacksResult.success ? feedbacksResult.data : [],
    cardPaymentsEnabled,
    likertRespondents,
  }
}

const { inProgress, recentFeedbacks: feedbacksCopy } = adminDashboardCopy

// What needs the admin now. The full events table lives on Eventos, and
// settings and numbers are in the menu.
const AdminDashboard = ({ loaderData }: Route.ComponentProps) => {
  const {
    eventsInProgress,
    recentFeedbacks,
    cardPaymentsEnabled,
    likertRespondents,
  } = loaderData

  return (
    <>
      <h1>{adminDashboardCopy.title}</h1>

      <section className="flex flex-col gap-4">
        <h2>{inProgress.title}</h2>
        {eventsInProgress.length > 0 ? (
          <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3">
            {eventsInProgress.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isAdmin={true}
                data-testid="admin-event-card"
                cardPaymentsEnabled={cardPaymentsEnabled}
              >
                <ul
                  aria-label={inProgress.numbersLabel}
                  className="flex flex-wrap gap-x-8 gap-y-2"
                >
                  {(
                    [
                      [inProgress.applications, event.applications],
                      [inProgress.accepted, event.accepted],
                      [inProgress.paid, event.paid],
                    ] as const
                  ).map(([label, value]) => (
                    <li key={label} className="flex flex-col">
                      <span className="text-sm text-muted-foreground">
                        {label}
                      </span>
                      <span className="text-2xl font-bold tabular-nums">
                        {value}
                      </span>
                    </li>
                  ))}
                </ul>
              </EventCard>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">{inProgress.empty}</p>
        )}
      </section>

      <Separator />

      <LikertProgress {...likertRespondents} />

      <Separator />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>{feedbacksCopy.title}</h2>
          <Button asChild>
            <Link to={ADMIN_FEEDBACKS}>{feedbacksCopy.cta}</Link>
          </Button>
        </div>

        {recentFeedbacks.length > 0 ? (
          <RecentFeedbacksTable feedbacks={recentFeedbacks} />
        ) : (
          <p className="text-muted-foreground">{feedbacksCopy.empty}</p>
        )}
      </section>
    </>
  )
}

export default AdminDashboard
