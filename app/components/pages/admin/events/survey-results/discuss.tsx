import { MessageSquareWarning } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { useFetcher } from "react-router"
import { toast } from "sonner"
import type { SurveyResultAnswer } from "~/business/survey/survey-results.server"
import { Button } from "~/components/ui/button"
import { adminSurveyCopy } from "~/copy/admin/survey"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"
import { discussTone } from "./tones"

const {
  admin: {
    events: { ADMIN_EVENT_SURVEY_DISCUSS_COMMIT },
  },
} = paths

const copy = adminSurveyCopy.discuss

type AnswerCardProps = {
  eventId: string
  answer: SurveyResultAnswer
  heading: ReactNode
  children: ReactNode
}

/**
 * One answer with its Discutir button, highlighted while marked. The mark
 * shows at once; the page's reload after the save brings the stored value.
 */
export function AnswerCard({ eventId, answer, heading, children }: AnswerCardProps) {
  const fetcher = useFetcher<{ ok: boolean }>()

  const pending = fetcher.formData?.get("discuss")
  const discuss = pending == null ? answer.discuss : pending === "true"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok === false) {
      toast.error(copy.saveFailed)
    }
  }, [fetcher.state, fetcher.data])

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-transparent bg-muted/50 p-3",
        discuss && discussTone,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">{heading}</div>
        <Button
          type="button"
          size="sm"
          variant={discuss ? "default" : "outline"}
          aria-pressed={discuss}
          className="gap-2"
          onClick={() =>
            fetcher.submit(
              {
                profileId: answer.profileId,
                answerId: answer.id,
                discuss: String(!discuss),
              },
              { method: "POST", action: ADMIN_EVENT_SURVEY_DISCUSS_COMMIT(eventId) },
            )
          }
        >
          <MessageSquareWarning className="size-4" aria-hidden />
          {discuss ? copy.marked : copy.action}
        </Button>
      </div>
      {children}
    </li>
  )
}
