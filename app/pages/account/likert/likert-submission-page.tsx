import { redirect } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { canSeeLikert } from "~/business/profile/likert-answers.server"
import { inCanonicalOrder } from "~/business/profile/likert-canonical-order.server"
import { getLikertSubmission } from "~/business/profile/likert-submissions.server"
import { Button } from "~/components/atoms/button/button"
import { LikertAnsweredGrid } from "~/components/molecules/likert-answered-grid/likert-answered-grid"
import { LikertAnsweredStatement } from "~/components/molecules/likert-answered-statement/likert-answered-statement"
import { likertPageCopy as copy } from "~/copy/account"
import { metaCopy } from "~/copy/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/likert-submission-page"

const {
  dash: {
    account: { ACCOUNT },
    participant: { MY_PARTIES },
  },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.likert.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.submissionId)

  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile || !(await canSeeLikert(currentProfile))) {
    return redirect(ACCOUNT)
  }

  const submission = await getLikertSubmission(
    params.submissionId,
    currentProfile,
  )

  // This page is the person's own history. An admin reading someone else's
  // answers does it from the participant's page instead.
  if (!submission || submission.profileId !== currentProfile.id) {
    return redirect(MY_PARTIES)
  }

  const { answers } = await inCanonicalOrder(submission)

  return {
    submittedAt: submission.submittedAt.toISOString(),
    answers: answers.map(({ statementText, answer, comment }) => ({
      statementText,
      answer,
      comment,
    })),
  }
}

const LikertSubmissionPage = ({ loaderData }: Route.ComponentProps) => {
  const { submittedAt, answers } = loaderData

  return (
    <>
      <h1>
        {copy.submissionTitle(formatDateTime(submittedAt).full ?? submittedAt)}
      </h1>

      <div className="flex flex-col gap-8">
        <LikertAnsweredGrid breakOut>
          {answers.map(({ statementText, answer, comment }, index) => (
            <LikertAnsweredStatement
              key={index}
              number={index + 1}
              statementText={statementText}
              answer={answer}
              comment={comment}
              commentLabel={copy.commentLabel}
            />
          ))}
        </LikertAnsweredGrid>

        <Button variant="outline" to={MY_PARTIES}>
          {copy.backToHistory}
        </Button>
      </div>
    </>
  )
}

export default LikertSubmissionPage
