import { useCallback } from "react"
import { useNavigate } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { postEventSurveyCache } from "~/business/cms/post-event-survey-cache.server"
import { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { findSurveyAccess } from "~/business/survey/survey-access.server"
import { hasAnsweredSurvey } from "~/business/survey/survey-submissions.server"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { toSurveyAnswers } from "~/components/forms/custom/survey/to-survey-answers"
import { commitJson } from "~/components/forms/runtime/commit-json"
import type { Answers } from "~/components/forms/runtime/question.types"
import {
  SurveyAnswer,
  type SurveyState,
} from "~/components/pages/survey/survey-answer"
import { metaCopy } from "~/copy/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { createMetaArray } from "~/lib/helpers/meta"
import { logger } from "~/lib/logger/logger.server"
import paths from "~/lib/paths"
import type { Route } from "./+types/survey-page"

const {
  root: { SURVEY_COMMIT },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.survey.title)
}

async function decideState(
  eventId: string,
  profileId: string | null,
): Promise<{ state: SurveyState; eventTitle: string | null }> {
  // Signed in without a profile, nobody could have attended.
  if (!profileId) return { state: "not-attended", eventTitle: null }

  const [{ access, eventTitle }, answered] = await Promise.all([
    findSurveyAccess(eventId, profileId),
    hasAnsweredSurvey(eventId, profileId),
  ])
  if (access === "not-found") return { state: access, eventTitle }

  // Coming back to the link after sending says so, whatever the date.
  if (answered) {
    return { state: "answered", eventTitle }
  }

  return { state: access === "allowed" ? "answer" : access, eventTitle }
}

export async function loader({ request, params }: Route.LoaderArgs) {
  // A link that is no event id at all is a 404, before any query.
  assertUuidParams(params.festa)
  const { currentProfile } = await getUserContext(request, params)
  const eventId = params.festa
  const profileId = currentProfile?.id ?? null

  const [{ state, eventTitle }, systemCopy] = await Promise.all([
    decideState(eventId, profileId),
    loadSystemCopy(surveySystemCopyPage, request),
  ])

  // The survey as Sanity has it now; Sanity down says the survey is
  // unavailable instead of failing.
  const survey =
    state === "answer"
      ? await postEventSurveyCache
          .get()
          .catch((error: unknown) => {
            logger.error("Could not load the post-event survey", {
              error: error instanceof Error ? error.message : String(error),
            })
            return null
          })
      : null

  return {
    // Questions, not items: a survey of text blocks alone asks nothing.
    state:
      state === "answer" && !survey?.questions.length ? "unavailable" : state,
    eventId,
    eventTitle,
    profileId,
    survey,
    systemCopy,
  }
}

const SurveyPage = ({ loaderData }: Route.ComponentProps) => {
  const { state, eventId, eventTitle, profileId, survey } = loaderData
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    surveySystemCopyPage,
    loaderData.systemCopy,
  )

  const commit = useCallback(
    async (answers: Answers) =>
      commitJson(
        SURVEY_COMMIT(eventId),
        toSurveyAnswers(survey?.questions ?? [], answers),
        (pathname) => void navigate(pathname),
      ),
    [eventId, survey, navigate],
  )

  return (
    <>
      {live}
      <SurveyAnswer
        state={state}
        eventId={eventId}
        eventTitle={eventTitle}
        profileId={profileId}
        survey={survey}
        text={text}
        commit={commit}
      />
    </>
  )
}

export default SurveyPage
