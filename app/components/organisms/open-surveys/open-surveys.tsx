import { Button } from "~/components/atoms/button/button"
import { wholeDaysToAnswer } from "~/business/survey/survey-access"
import { dashboardCopy } from "~/copy/dashboard"
import paths from "~/lib/paths"

const {
  root: { SURVEY },
} = paths

const copy = dashboardCopy.openSurveys

type OpenSurveysProps = {
  surveys: { eventId: string; title: string | null; closesAt: string }[]
  now?: Date
}

/** The post-event surveys the person may answer now, on top of the dashboard. */
export function OpenSurveys({ surveys, now = new Date() }: OpenSurveysProps) {
  if (surveys.length === 0) return null

  return (
    <ul aria-label={copy.label} className="flex flex-col gap-4">
      {surveys.map((survey) => (
        <li
          key={survey.eventId}
          className="flex flex-col gap-5 rounded-xl bg-blue p-5 text-white shadow-sm sm:flex-row sm:items-center sm:gap-8 sm:p-8"
        >
          <div className="flex flex-1 items-start gap-4">
            <span aria-hidden className="text-4xl leading-none sm:text-6xl">
              {copy.icon}
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold opacity-85 sm:text-base">
                {copy.eyebrowWithDeadline(
                  wholeDaysToAnswer(new Date(survey.closesAt), now),
                )}
              </p>
              <h3 className="border-b-0 pb-0 text-white">{survey.title}</h3>
              <p className="text-sm opacity-90 sm:text-base">{copy.lead}</p>
            </div>
          </div>
          <Button
            to={SURVEY(survey.eventId)}
            variant="outline"
            size="lg"
            className="h-12 border-white bg-white px-8 text-base font-bold text-black hover:bg-white/90"
          >
            {copy.answer}
          </Button>
        </li>
      ))}
    </ul>
  )
}
