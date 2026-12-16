import { ArrowLeft, MessageSquareWarning } from "lucide-react"
import { useEffect } from "react"
import { useFetcher } from "react-router"
import { toast } from "sonner"
import type {
  SurveyResponse as SurveyResponseData,
  SurveyResponseAnswer,
} from "~/business/survey/survey-results.server"
import { Link } from "~/components/atoms/link/link"
import { Button } from "~/components/ui/button"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { likertCopy, ratingCopy } from "~/copy/forms"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"

const {
  admin: {
    events: { ADMIN_EVENT_SURVEY },
  },
} = paths

const copy = adminSurveyCopy.response

const LIKERT_LABELS = Object.values(likertCopy.choices)

const ratingLabel = (rating: number) =>
  rating === 1 ? ratingCopy.lowest : rating === 5 ? ratingCopy.highest : null

function AnswerValue({ answer }: { answer: SurveyResponseAnswer }) {
  if (answer.answerType === "rating" && answer.rating !== null) {
    return <p>{copy.rating(answer.rating, ratingLabel(answer.rating))}</p>
  }

  if (answer.answerType === "likert" && answer.rating !== null) {
    return <p>{LIKERT_LABELS[answer.rating - 1] ?? answer.rating}</p>
  }

  if (answer.choiceLabels?.length) {
    return (
      <ul className="list-inside list-disc">
        {answer.choiceLabels.map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
    )
  }

  if (answer.text) {
    return <p className="whitespace-pre-wrap">{answer.text}</p>
  }

  return null
}

type DiscussFetcherData = { ok: boolean }

function AnswerCard({ answer }: { answer: SurveyResponseAnswer }) {
  const fetcher = useFetcher<DiscussFetcherData>()

  // Shown as asked right away; the page's reload brings the saved value.
  const pending = fetcher.formData?.get("discuss")
  const discuss = pending === undefined ? answer.discuss : pending === "true"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok === false) {
      toast.error(copy.saveFailed)
    }
  }, [fetcher.state, fetcher.data])

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border p-4",
        discuss &&
          "border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-950/40",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold">{answer.questionText}</h3>
        <Button
          type="button"
          size="sm"
          variant={discuss ? "default" : "outline"}
          aria-pressed={discuss}
          className="gap-2"
          onClick={() =>
            fetcher.submit(
              {
                intent: "discuss",
                answerId: answer.id,
                discuss: String(!discuss),
              },
              { method: "POST" },
            )
          }
        >
          <MessageSquareWarning className="size-4" aria-hidden />
          {copy.discuss}
        </Button>
      </div>

      {discuss && (
        <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
          {copy.marked}
        </span>
      )}

      <AnswerValue answer={answer} />

      {answer.comment && (
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">{copy.comment}</span>
          <p className="whitespace-pre-wrap">{answer.comment}</p>
        </div>
      )}
    </li>
  )
}

type SurveyResponseProps = {
  eventId: string
  response: SurveyResponseData
}

export function SurveyResponse({ eventId, response }: SurveyResponseProps) {
  return (
    <div className="space-y-6">
      <Link
        to={ADMIN_EVENT_SURVEY(eventId)}
        className="inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {copy.back}
      </Link>

      <div className="space-y-1">
        <h2>{copy.title(response.name)}</h2>
        <p className="text-sm text-muted-foreground">
          {copy.submittedAt(
            formatDateTime(response.submittedAt.toISOString()).full ?? "",
          )}
        </p>
      </div>

      <ol className="flex flex-col gap-4">
        {response.answers.map((answer) => (
          <AnswerCard key={answer.id} answer={answer} />
        ))}
      </ol>
    </div>
  )
}
