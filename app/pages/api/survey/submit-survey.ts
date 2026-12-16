import type { ActionFunctionArgs } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import {
  type SaveSurveyResult,
  saveSurveySubmission,
} from "~/business/survey/survey-submissions.server"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"

type Refusal = Extract<SaveSurveyResult, { ok: false }>["reason"]

const MESSAGE_OF: Record<Refusal, keyof typeof surveySystemCopyPage.fields> = {
  "already-answered": "answered",
  closed: "closed",
  "not-open": "notOpen",
  "not-attended": "notAttended",
  "not-found": "notFound",
  "no-survey": "unavailable",
  // The page checks the answers against the survey it was given; refused
  // here, the survey most likely changed in between.
  invalid: "surveyChanged",
}

export async function action({ request, params }: ActionFunctionArgs) {
  assertUuidParams(params.festa)
  const { currentProfile } = await getUserContext(request, params)
  // Signed in without a profile, nobody could have attended.
  if (!currentProfile) {
    return Response.json({ ok: false, errors: [] }, { status: 403 })
  }

  let answers: unknown
  try {
    answers = await request.json()
  } catch {
    return Response.json({ ok: false, errors: [] }, { status: 400 })
  }

  const result = await saveSurveySubmission(
    currentProfile,
    params.festa as string,
    answers,
  )
  if (result.ok) return Response.json({ ok: true })

  const copy = await loadPublishedSystemCopy(surveySystemCopyPage)
  return Response.json(
    {
      ok: false,
      errors: [],
      message: systemCopyText(copy[MESSAGE_OF[result.reason]]),
    },
    { status: 422 },
  )
}
