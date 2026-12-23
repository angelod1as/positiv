import type { FC } from "react"
import { Await } from "react-router"
import { Suspense } from "react"
import { redirectWithInfo } from "remix-toast"
import { getContext, getUserContext } from "~/business/auth/auth.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { applyToEvent } from "~/business/application/apply-to-event.server"
import { cancelApplicationToEvent } from "~/business/application/cancel-application-to-event.server"
import { hasEverApplied } from "~/business/application/has-ever-applied.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
  systemCopyText,
} from "~/business/cms/system-copy"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import {
  loadPublishedSystemCopy,
  loadSystemCopy,
} from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Button } from "~/components/atoms/button/button"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { EventCard } from "~/components/organisms/event-card/event-card"
import { EventListSkeleton } from "~/components/organisms/event-list/event-list-skeleton"
import { dashboardCopy } from "~/copy/dashboard"
import { metaCopy } from "~/copy/meta"
import { trackEvent } from "~/lib/analytics/umami"
import { logger } from "~/lib/logger/logger.server"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Event } from "~types/database/entities.types"
import { getNextEvents } from "~/business/event/get-next-events.server"
import { listOpenSurveys } from "~/business/survey/survey-access.server"
import { OpenSurveys } from "~/components/organisms/open-surveys/open-surveys"
import { listAttendedEvents } from "~/business/application/attended-events.server"
import { summarizeAttendance } from "~/business/application/attended-events"
import { MemberStrip } from "~/components/organisms/member-strip/member-strip"
import type { Route } from "./+types/dashboard-page"
import { splitEvents } from "./utils/split-events"
import { readFormData } from "~/lib/request/read-form-data.server"

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.dashboard.title)
}

const {
  dash: {
    participant: { AGREE_TO_TERMS, RULES },
  },
} = paths

// The application form asks who referred the person, and it is the one answer
// it will not take empty.
const ADMIN_APPLICATION_REFERRED = "Administração"

type DashboardTexts = Texts<keyof typeof dashboardSystemCopyPage.fields>

async function loadEvents(profileId: string) {
  const result = await getNextEvents(profileId)

  if (!result.success) {
    // Throwing an error allows the <Await> component's errorElement to catch it
    throw new Error(
      result.errors.map((e) => e.message).join(", ") ||
        systemCopyText(
          (await loadPublishedSystemCopy(dashboardSystemCopyPage)).loadFailed,
        ),
    )
  }

  return result.data
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getContext(request, params)

  if (!currentProfile?.basic_data_filled) {
    const text = await loadPublishedSystemCopy(dashboardSystemCopyPage)
    throw await redirectWithInfo(
      AGREE_TO_TERMS,
      systemCopyText(text.termsRequired),
    )
  }

  // Start the event query before awaiting the flag, so the two run concurrently
  // rather than one after the other
  const events = loadEvents(currentProfile.id)

  const [everApplied, cardPaymentsEnabled, systemCopy, openSurveys, attended] =
    await Promise.all([
      hasEverApplied(currentProfile.id),
      isCardPaymentsEnabled(),
      loadSystemCopy(dashboardSystemCopyPage, request),
      // A way into the survey, not the dashboard itself: failing leaves it out.
      listOpenSurveys(currentProfile.id).catch((error: unknown) => {
        logger.error("Could not list the open surveys", {
          profileId: currentProfile.id,
          error: error instanceof Error ? error.message : String(error),
        })
        return []
      }),
      // The strip is extra, not the dashboard itself: failing leaves it out.
      listAttendedEvents(currentProfile.id).catch((error: unknown) => {
        logger.error("Could not list the attended events", {
          profileId: currentProfile.id,
          error: error instanceof Error ? error.message : String(error),
        })
        return []
      }),
    ])

  // Return object with unawaited promise for streaming
  // No defer() wrapper needed in React Router 7
  return {
    events,
    hasEverApplied: everApplied,
    canApplyDirectly: can(currentProfile, PERMISSIONS.EVENTS_APPLY_DIRECT),
    appliesAsStaff: can(currentProfile, PERMISSIONS.EVENTS_APPLY_AS_STAFF),
    cardPaymentsEnabled,
    systemCopy,
    openSurveys,
    attendance: summarizeAttendance(attended),
    // The survey deadline counts days from here, so the browser renders
    // the same "Fecha em N dias" the server did.
    now: new Date().toISOString(),
  }
}

export async function action({ request, params }: Route.ClientActionArgs) {
  const formData = await readFormData(request.clone())
  const fetchId = formData.get("fetchId")?.toString()
  const eventId = formData.get("eventId")?.toString()

  if (fetchId === "handleConfirmCancel") {
    const { currentProfile } = await getContext(request, params)

    const result = await cancelApplicationToEvent({
      eventId,
      profileId: currentProfile?.id,
      reason: formData.get("reason")?.toString(),
    })

    if (!result.success) {
      logger.error("Could not cancel an application", {
        eventId,
        profileId: currentProfile?.id,
        errors: result.errors.map((e) => e.message),
      })
      const text = await loadPublishedSystemCopy(dashboardSystemCopyPage)
      return { error: systemCopyText(text.cancelFailed) }
    }

    return { ok: true }
  }

  if (fetchId === "handleAdminApply") {
    const context = await getUserContext(request, params)

    // The only gate this application has. Whoever lacks the permission walks
    // the whole flow, quiz included, exactly as before.
    if (!can(context.currentProfile, PERMISSIONS.EVENTS_APPLY_DIRECT)) {
      return { error: dashboardCopy.directApply.notAllowed }
    }

    if (!eventId) return { error: dashboardCopy.directApply.eventNotFound }

    const result = await applyToEvent(
      {
        eventId,
        applicationDate: new Date(),
        referred: ADMIN_APPLICATION_REFERRED,
        skipEmail: true,
      },
      context,
    )

    if (!result.success) {
      return {
        error: result.errors[0]?.message ?? dashboardCopy.directApply.failed,
      }
    }

    return { ok: true }
  }

  return
}

// The completions are reported from here because the browser is the one
// visitor Umami should see, and the card that asked is gone by the time the
// answer lands: the revalidated event moves to the other list.
export async function clientAction({
  request,
  serverAction,
}: Route.ClientActionArgs) {
  const formData = await request.clone().formData()
  const fetchId = formData.get("fetchId")?.toString()
  const eventId = formData.get("eventId")?.toString()

  const result = await serverAction()

  if (result && "ok" in result && eventId) {
    if (fetchId === "handleConfirmCancel") {
      trackEvent("cancellation_completed", { eventId })
    }
    if (fetchId === "handleAdminApply") {
      trackEvent("direct_application_completed", { eventId })
    }
  }

  return result
}

export const EventsContent: FC<{
  events: Event[]
  hasEverApplied: boolean
  canApplyDirectly?: boolean
  appliesAsStaff?: boolean
  cardPaymentsEnabled?: boolean
  text?: DashboardTexts
}> = ({
  events,
  hasEverApplied,
  canApplyDirectly,
  appliesAsStaff,
  cardPaymentsEnabled,
  text = fallbackSystemCopy(dashboardSystemCopyPage),
}) => {
  const { applied, available } = splitEvents(events)

  return (
    <>
      {!hasEverApplied && (
        <Alert>
          <AlertTitle>
            <SystemCopy inline value={text.welcomeTitle} />
          </AlertTitle>
          <AlertDescription>
            <SystemCopy inline value={text.welcomeBody} />
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 border-b pb-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="border-b-0 pb-0">
            <SystemCopy inline value={text.appliedHeading} />
          </h2>
          <Button to={RULES} variant="outline">
            {dashboardCopy.rulesLink}
          </Button>
        </div>
        {applied.length ? (
          <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3">
            {applied.map((event) => (
              <EventCard
                data-testid="event-card-applied"
                key={event.id}
                event={event}
                cardPaymentsEnabled={cardPaymentsEnabled}
                text={text}
              />
            ))}
          </div>
        ) : (
          <SystemCopy value={text.emptyApplied} />
        )}
      </div>

      <div className="flex flex-col gap-4">
        <h2>
          <SystemCopy inline value={text.availableHeading} />
        </h2>
        {available.length ? (
          <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3">
            {available.map((event) => (
              <EventCard
                data-testid="event-card-available"
                key={event.id}
                event={event}
                directApply={canApplyDirectly}
                appliesAsStaff={appliesAsStaff}
                cardPaymentsEnabled={cardPaymentsEnabled}
                text={text}
              />
            ))}
          </div>
        ) : (
          <SystemCopy value={text.emptyAvailable} />
        )}
      </div>
    </>
  )
}

const DashboardPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    dashboardSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <Suspense fallback={<EventListSkeleton text={text} />}>
      {live}
      {(loaderData.openSurveys.length > 0 || loaderData.attendance) && (
        <div className="flex flex-col gap-4">
          <OpenSurveys
            surveys={loaderData.openSurveys}
            now={new Date(loaderData.now)}
          />
          <MemberStrip summary={loaderData.attendance} />
        </div>
      )}
      <Await resolve={loaderData.events}>
        {(events) => (
          <EventsContent
            events={events}
            hasEverApplied={loaderData.hasEverApplied}
            canApplyDirectly={loaderData.canApplyDirectly}
            appliesAsStaff={loaderData.appliesAsStaff}
            cardPaymentsEnabled={loaderData.cardPaymentsEnabled}
            text={text}
          />
        )}
      </Await>
    </Suspense>
  )
}

export default DashboardPage
