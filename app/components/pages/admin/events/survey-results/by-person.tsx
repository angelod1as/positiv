import { ChevronLeft, ChevronRight } from "lucide-react"
import { useId } from "react"
import type {
  SurveyRespondent,
  SurveyResultAnswer,
  SurveyResultQuestion,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { Button } from "~/components/ui/button"
import { Label } from "~/components/ui/label"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { AnswerCard } from "./discuss"
import { ScoreChip } from "./score"
import { answersOf } from "./summarize"

const copy = adminSurveyCopy.person

function AnswerValue({
  question,
  answer,
}: {
  question: SurveyResultQuestion
  answer: SurveyResultAnswer
}) {
  if (answer.rating !== null) {
    return (
      <div>
        <ScoreChip answerType={question.answerType} score={answer.rating} />
      </div>
    )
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
  if (answer.text) return <p className="whitespace-pre-wrap">{answer.text}</p>
  return null
}

type ByPersonProps = {
  eventId: string
  results: SurveyResults
  people: SurveyRespondent[]
  profileId: string
  onlyDiscuss: boolean
  onOpenPerson: (profileId: string) => void
}

/** One person at a time, everything they answered, with a way to the next. */
export function ByPerson({
  eventId,
  results,
  people,
  profileId,
  onlyDiscuss,
  onOpenPerson,
}: ByPersonProps) {
  const selectId = useId()
  const index = Math.max(
    0,
    people.findIndex((person) => person.profileId === profileId),
  )
  const person = people[index]
  if (!person) return null

  const step = (by: number) => {
    const next = people[(index + by + people.length) % people.length]
    if (next) onOpenPerson(next.profileId)
  }

  const answers = answersOf(person.profileId, results).filter(
    ({ answer }) => !onlyDiscuss || answer?.discuss,
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-border p-3">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => step(-1)}
            aria-label={copy.previous}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Label htmlFor={selectId} className="sr-only">
            {copy.select}
          </Label>
          <select
            id={selectId}
            value={person.profileId}
            onChange={(event) => onOpenPerson(event.target.value)}
            className="h-9 w-56 rounded-md border border-input bg-background px-3 text-sm shadow-xs"
          >
            {people.map(({ profileId: id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => step(1)}
            aria-label={copy.next}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <span
          aria-live="polite"
          className="text-sm tabular-nums text-muted-foreground"
        >
          {copy.position(index + 1, people.length)}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-xl font-semibold">{person.name}</h3>
        <span className="text-sm text-muted-foreground">
          {copy.submittedAt(
            formatDateTime(person.submittedAt.toISOString()).full ?? "",
          )}
        </span>
      </div>

      <ul className="flex flex-col gap-1">
        {answers.map(({ question, answer }) =>
          answer ? (
            <AnswerCard
              key={question.key}
              eventId={eventId}
              answer={answer}
              heading={<span className="font-semibold">{question.text}</span>}
            >
              <AnswerValue question={question} answer={answer} />
              {answer.comment && (
                <div className="flex flex-col text-sm">
                  <span className="text-muted-foreground">{copy.comment}</span>
                  <p className="whitespace-pre-wrap">{answer.comment}</p>
                </div>
              )}
            </AnswerCard>
          ) : (
            <li key={question.key} className="flex flex-col gap-0.5 rounded-md bg-muted/50 px-3 py-1.5 text-sm">
              <span className="font-semibold">{question.text}</span>
              <span className="text-sm text-muted-foreground">{copy.noAnswer}</span>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}
