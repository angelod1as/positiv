import { useId } from "react"
import { redirect } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { getOwnSurveyAnswers } from "~/business/survey/survey-submissions.server"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { LikertAnsweredGrid } from "~/components/molecules/likert-answered-grid/likert-answered-grid"
import { SurveyAnsweredQuestion } from "~/components/molecules/survey-answered-question/survey-answered-question"
import { metaCopy } from "~/copy/meta"
import { surveyCopy } from "~/copy/survey"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/survey-answers-page"

const {
  dash: {
    participant: { MY_PARTIES },
  },
} = paths

const copy = surveyCopy.answers

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.surveyAnswers.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  // A link that is no event id at all is a 404, before any query.
  assertUuidParams(params.festa)
  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile) return redirect(MY_PARTIES)

  // Only the person's own answers are read: anyone else's link, or a party
  // they did not answer, leads back to their parties.
  const [own, systemCopy] = await Promise.all([
    getOwnSurveyAnswers(params.festa, { id: currentProfile.id }),
    loadSystemCopy(surveySystemCopyPage, request),
  ])
  if (!own) return redirect(MY_PARTIES)

  return {
    eventTitle: own.eventTitle,
    submittedAt: own.submittedAt.toISOString(),
    answers: own.answers,
    systemCopy,
  }
}

const SurveyAnswersPage = ({ loaderData }: Route.ComponentProps) => {
  const { eventTitle, submittedAt, answers } = loaderData
  const titleId = useId()
  const { copy: text, live } = useSystemCopy(
    surveySystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <h1 id={titleId}>
        <SystemCopy inline value={text.answersTitle} />
      </h1>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <p className="mb-0 flex flex-col">
            {eventTitle ? (
              <span className="font-semibold">{eventTitle}</span>
            ) : null}
            <span className="text-sm text-muted-foreground">
              {copy.submittedAt(formatDateTime(submittedAt).date ?? submittedAt)}
            </span>
          </p>
          <SystemCopy value={text.answersIntro} />
        </div>

        {answers.length > 0 ? (
          <LikertAnsweredGrid breakOut aria-labelledby={titleId}>
            {answers.map((answer, index) => (
              <SurveyAnsweredQuestion
                key={index}
                number={index + 1}
                answer={answer}
              />
            ))}
          </LikertAnsweredGrid>
        ) : (
          <SystemCopy value={text.answersEmpty} />
        )}

        <Button variant="outline" to={MY_PARTIES}>
          {copy.back}
        </Button>
      </div>
    </>
  )
}

export default SurveyAnswersPage
