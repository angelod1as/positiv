import { Link } from "react-router"
import type { SystemCopy as Texts } from "~/business/cms/system-copy"
import type { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { Alert, AlertDescription } from "~/components/ui/alert"
import { likertPageCopy as copy } from "~/copy/account"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import paths from "~/lib/paths"

const {
  dash: {
    account: { LIKERT_ANSWER, LIKERT_SUBMISSION },
  },
} = paths

type LikertHistoryProps = {
  submissions: { id: string; submittedAt: string }[]
  text: Texts<keyof typeof likertSystemCopyPage.fields>
  justSent: boolean
}

/** The person's Likert submissions, newest first, and a way to answer again. */
export function LikertHistory({
  submissions,
  text,
  justSent,
}: LikertHistoryProps) {
  const answered = submissions.length > 0

  return (
    <section id="escala" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b pb-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="border-b-0 pb-0">
          <SystemCopy inline value={text.title} />
        </h2>
        <Button to={LIKERT_ANSWER}>
          {answered ? copy.answerAgain : copy.answer}
        </Button>
      </div>

      {justSent ? (
        <Alert role="status">
          <AlertDescription>
            <SystemCopy inline value={text.sent} />
          </AlertDescription>
        </Alert>
      ) : null}

      <SystemCopy value={text.historyIntro} />

      {answered ? (
        <ul
          aria-label={copy.historyTitle}
          className="flex flex-col divide-y rounded-xl border bg-card shadow-sm"
        >
          {submissions.map(({ id, submittedAt }) => (
            <li key={id} className="px-5 py-3 sm:px-6">
              <Link to={LIKERT_SUBMISSION(id)} className="underline">
                {copy.submittedOn(
                  formatDateTime(submittedAt).full ?? submittedAt,
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <SystemCopy value={text.empty} />
      )}
    </section>
  )
}
