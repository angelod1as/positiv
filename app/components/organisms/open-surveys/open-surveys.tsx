import { ClipboardList } from "lucide-react"
import { Button } from "~/components/atoms/button/button"
import { dashboardCopy } from "~/copy/dashboard"
import paths from "~/lib/paths"

const {
  root: { SURVEY },
} = paths

const copy = dashboardCopy.openSurveys

type OpenSurveysProps = {
  surveys: { eventId: string; title: string | null }[]
}

/** The post-event surveys the person may answer now, on top of the dashboard. */
export function OpenSurveys({ surveys }: OpenSurveysProps) {
  if (surveys.length === 0) return null

  return (
    <ul aria-label={copy.label} className="flex flex-col gap-2">
      {surveys.map((survey) => (
        <li
          key={survey.eventId}
          className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3">
            <ClipboardList className="size-6 shrink-0" aria-hidden />
            <div className="flex flex-col">
              <span className="text-sm text-muted-foreground">
                {copy.eyebrow}
              </span>
              <span className="font-semibold">{survey.title}</span>
            </div>
          </div>
          <Button to={SURVEY(survey.eventId)}>{copy.answer}</Button>
        </li>
      ))}
    </ul>
  )
}
