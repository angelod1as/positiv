import { Link2, MessageSquareWarning } from "lucide-react"
import { toast } from "sonner"
import type { SurveyOverview } from "~/business/survey/survey-results.server"
import { Link } from "~/components/atoms/link/link"
import { Button } from "~/components/ui/button"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import paths from "~/lib/paths"

const {
  admin: {
    events: { ADMIN_EVENT_SURVEY_RESPONSE },
  },
} = paths

const copy = adminSurveyCopy.results

type SurveyResultsSectionProps = {
  eventId: string
  surveyUrl: string
  surveyEnabled: boolean
  overview: SurveyOverview
}

export function SurveyResultsSection({
  eventId,
  surveyUrl,
  surveyEnabled,
  overview,
}: SurveyResultsSectionProps) {
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(surveyUrl)
      toast.success(copy.linkCopied)
    } catch {
      toast.error(copy.copyFailed)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2>{copy.title}</h2>

      {surveyEnabled ? (
        <div>
          <Button variant="outline" onClick={copyLink} className="gap-2">
            <Link2 className="size-4" aria-hidden />
            {copy.copyLink}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{copy.switchedOff}</p>
      )}

      <p className="flex flex-wrap gap-x-4 font-medium">
        <span>{copy.attended(overview.attended)}</span>
        <span>{copy.answered(overview.respondents.length)}</span>
      </p>

      {overview.respondents.length === 0 ? (
        <p className="text-muted-foreground">{copy.noRespondents}</p>
      ) : (
        <ul
          aria-label={copy.respondentsLabel}
          className="flex flex-col divide-y divide-border rounded-xl border border-border"
        >
          {overview.respondents.map((respondent) => (
            <li
              key={respondent.profileId}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div className="flex flex-col">
                <Link
                  to={ADMIN_EVENT_SURVEY_RESPONSE(eventId, respondent.profileId)}
                >
                  {respondent.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {copy.submittedAt(
                    formatDateTime(respondent.submittedAt.toISOString()).full ??
                      "",
                  )}
                </span>
              </div>
              {respondent.discussCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                  <MessageSquareWarning className="size-4" aria-hidden />
                  {copy.toDiscuss(respondent.discussCount)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
