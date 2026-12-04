import { Link, redirect, useLocation } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { canSeeLikert } from "~/business/profile/likert-answers.server"
import { listLikertSubmissions } from "~/business/profile/likert-submissions.server"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Alert, AlertDescription } from "~/components/ui/alert"
import { likertPageCopy as copy } from "~/copy/account"
import { metaCopy } from "~/copy/meta"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/likert-page"

const {
  dash: {
    account: { ACCOUNT, LIKERT_ANSWER, LIKERT_SUBMISSION },
  },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.likert.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile || !(await canSeeLikert(currentProfile))) {
    return redirect(ACCOUNT)
  }

  const [submissions, systemCopy] = await Promise.all([
    listLikertSubmissions(currentProfile.id, currentProfile),
    loadSystemCopy(likertSystemCopyPage, request),
  ])

  return {
    submissions: submissions.map(({ id, submittedAt }) => ({
      id,
      submittedAt: submittedAt.toISOString(),
    })),
    systemCopy,
  }
}

const LikertPage = ({ loaderData }: Route.ComponentProps) => {
  const { submissions } = loaderData
  const { copy: text, live } = useSystemCopy(
    likertSystemCopyPage,
    loaderData.systemCopy,
  )
  const answered = submissions.length > 0
  const location = useLocation()
  const justSent =
    (location.state as { likertSent?: boolean } | null)?.likertSent === true

  return (
    <>
      {live}
      <h1>
        <SystemCopy inline value={text.title} />
      </h1>

      <div className="flex flex-col gap-8">
        {justSent ? (
          <Alert role="status">
            <AlertDescription>
              <SystemCopy inline value={text.sent} />
            </AlertDescription>
          </Alert>
        ) : null}

        <SystemCopy value={text.historyIntro} />

        <Button to={LIKERT_ANSWER}>
          {answered ? copy.answerAgain : copy.answer}
        </Button>

        {answered ? (
          <section className="flex flex-col gap-4">
            <h2>{copy.historyTitle}</h2>
            <ul className="flex flex-col gap-2">
              {submissions.map(({ id, submittedAt }) => (
                <li key={id}>
                  <Link to={LIKERT_SUBMISSION(id)} className="underline">
                    {copy.submittedOn(
                      formatDateTime(submittedAt).full ?? submittedAt,
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <SystemCopy value={text.empty} />
        )}
      </div>
    </>
  )
}

export default LikertPage
