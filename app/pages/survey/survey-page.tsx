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
import { createMetaArray } from "~/lib/helpers/meta"
import { logger } from "~/lib/logger/logger.server"
import paths from "~/lib/paths"
import type { Route } from "./+types/survey-page"

const {
  root: { SURVEY_COMMIT },
} = paths

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.survey.title)
}

async function decideState(
  eventId: string,
  profileId: string | null,
): Promise<{ state: SurveyState; eventTitle: string | null }> {
  // Postgres throws on an id it cannot read as a uuid: no event has it.
  if (!UUID.test(eventId)) return { state: "not-found", eventTitle: null }

  // Signed in without a profile, nobody could have attended.
  if (!profileId) return { state: "not-attended", eventTitle: null }

  const { access, eventTitle } = await findSurveyAccess(eventId, profileId)
  if (access === "not-found") return { state: access, eventTitle }

  // Coming back to the link after sending says so, whatever the date.
  if (await hasAnsweredSurvey(eventId, profileId)) {
    return { state: "answered", eventTitle }
  }

  return { state: access === "allowed" ? "answer" : access, eventTitle }
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  const eventId = params.festa
  const profileId = currentProfile?.id ?? null

  const [{ state, eventTitle }, systemCopy] = await Promise.all([
    decideState(eventId, profileId),
    loadSystemCopy(surveySystemCopyPage, request),
  ])

  // The questions as Sanity has them now; Sanity down says the survey is
  // unavailable instead of failing.
  const questions =
    state === "answer"
      ? await postEventSurveyCache
          .get()
          .then((survey) => survey?.questions ?? null)
          .catch((error: unknown) => {
            logger.error("Could not load the post-event survey", {
              error: error instanceof Error ? error.message : String(error),
            })
            return null
          })
      : null

  return {
    state: state === "answer" && !questions?.length ? "unavailable" : state,
    eventId,
    eventTitle,
    profileId,
    questions,
    systemCopy,
  }
}

const SurveyPage = ({ loaderData }: Route.ComponentProps) => {
  const { state, eventId, eventTitle, profileId, questions } = loaderData
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    surveySystemCopyPage,
    loaderData.systemCopy,
  )

  const commit = useCallback(
    async (answers: Answers) =>
      commitJson(
        SURVEY_COMMIT(eventId),
        toSurveyAnswers(questions ?? [], answers),
        (pathname) => void navigate(pathname),
      ),
    [eventId, questions, navigate],
  )

  return (
    <>
      {live}
      <SurveyAnswer
        state={state}
        eventId={eventId}
        eventTitle={eventTitle}
        profileId={profileId}
        questions={questions}
        text={text}
        commit={commit}
      />
    </>
  )
}

export default SurveyPage
