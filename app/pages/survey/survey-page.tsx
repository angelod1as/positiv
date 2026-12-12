import { redirect } from "react-router"
import { getContext } from "~/business/auth/auth.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { decideSurveyAccess } from "~/business/survey/survey-access"
import { findSurveyEvent } from "~/business/survey/survey-access.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Link } from "~/components/atoms/link/link"
import { surveyCopy } from "~/copy/events"
import { metaCopy } from "~/copy/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/survey-page"

const {
  auth: { LOGIN },
  dash: { DASHBOARD },
  root: { SURVEY },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.dashboard.title)
}

/**
 * Public on purpose: the link is pasted in the event's WhatsApp group, and
 * whoever clicks it is often signed out. The login brings them back here, and
 * the signed-in profile is what decides whether they answer.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const eventId = params.eventId
  assertUuidParams(eventId)

  const { currentProfile } = await getContext(request, params)

  if (!currentProfile) {
    const destination = encodeURIComponent(SURVEY(eventId))
    return redirect(`${LOGIN}?redirect_to=${destination}`)
  }

  const [surveyEnabled, { event, attendance }] = await Promise.all([
    isSurveyEnabled(),
    findSurveyEvent(eventId, currentProfile.id),
  ])

  const access = decideSurveyAccess({
    surveyEnabled,
    isAdmin: can(currentProfile, PERMISSIONS.ADMIN_PANEL),
    event,
    attendance,
    now: new Date(),
  })

  const mayAnswer = access === "allowed" || access === "test"

  return {
    access,
    eventTitle: mayAnswer ? (event?.title ?? null) : null,
    systemCopy: await loadSystemCopy(dashboardSystemCopyPage, request),
  }
}

const refusals = {
  "not-found": ["surveyNotFoundTitle", "surveyNotFound"],
  "not-open": ["surveyNotOpenTitle", "surveyNotOpen"],
  closed: ["surveyClosedTitle", "surveyClosed"],
  "not-attended": ["surveyNotAttendedTitle", "surveyNotAttended"],
} as const

const SurveyPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    dashboardSystemCopyPage,
    loaderData.systemCopy,
  )
  const { access, eventTitle } = loaderData

  // The questions arrive in WEB-133; until then a person who may answer sees
  // the event and a placeholder.
  if (access === "allowed" || access === "test") {
    return (
      <div className="flex flex-col gap-4 my-12 px-4">
        {live}
        <h1>{surveyCopy.heading}</h1>
        {eventTitle && <p className="text-xl">{eventTitle}</p>}
        {access === "test" && <SystemCopy value={text.surveyTest} />}
        <SystemCopy value={text.surveySoon} />
      </div>
    )
  }

  const [title, body] = refusals[access]

  return (
    <div className="flex flex-col gap-4 my-12 px-4">
      {live}
      <h1>
        <SystemCopy inline value={text[title]} />
      </h1>
      <SystemCopy value={text[body]} />
      <Link to={DASHBOARD}>{surveyCopy.backToDashboard}</Link>
    </div>
  )
}

export default SurveyPage
