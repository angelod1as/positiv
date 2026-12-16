import type {
  SurveyResultQuestion,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { cn } from "~/lib/utils"
import { AnswerCard } from "./discuss"
import { ScoreChip } from "./score"
import { scoreBars } from "./tones"
import {
  isScore,
  scoreLabel,
  summarizeQuestion,
  type Person,
} from "./summarize"

const copy = adminSurveyCopy.question

type OpenPerson = (profileId: string) => void

const anchor = (key: string) => `pergunta-${key}`

function NameButton({ person, onOpen }: { person: Person; onOpen: OpenPerson }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(person.profileId)}
      className="font-semibold underline underline-offset-2 hover:text-primary"
    >
      {person.name}
    </button>
  )
}

function Bar({
  label,
  people,
  total,
  tone,
  onOpen,
}: {
  label: string
  people: Person[]
  total: number
  tone: string
  onOpen: OpenPerson
}) {
  const width = total ? Math.round((people.length / total) * 100) : 0
  return (
    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-3">
      <span className="text-sm">{label}</span>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", tone)} style={{ width: `${width}%` }} />
          </div>
          <span className="w-6 text-right text-sm font-semibold">{people.length}</span>
        </div>
        {people.length > 0 && (
          <ul aria-label={copy.people(label)} className="flex flex-wrap gap-1">
            {people.map((person) => (
              <li key={person.profileId}>
                <button
                  type="button"
                  onClick={() => onOpen(person.profileId)}
                  className="rounded-full border border-border bg-background px-2 py-0.5 text-xs hover:border-primary"
                >
                  {person.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function QuestionResults({
  eventId,
  number,
  question,
  results,
  onlyDiscuss,
  onOpen,
}: {
  eventId: string
  number: number
  question: SurveyResultQuestion
  results: SurveyResults
  onlyDiscuss: boolean
  onOpen: OpenPerson
}) {
  const summary = summarizeQuestion(question, results)
  const entries = onlyDiscuss
    ? summary.entries.filter(({ answer }) => answer.discuss)
    : summary.entries
  const scored = isScore(question.answerType)
  const entriesLabel =
    question.answerType === "text"
      ? copy.writtenAnswers(entries.length)
      : scored
        ? copy.comments(entries.length)
        : copy.choiceComments(entries.length)

  return (
    <section
      id={anchor(question.key)}
      aria-labelledby={`${anchor(question.key)}-title`}
      className="flex scroll-mt-4 flex-col gap-4 rounded-xl border border-border p-5"
    >
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {copy.eyebrow(number, copy.kinds[question.answerType])}
        </span>
        <h3 id={`${anchor(question.key)}-title`} className="text-lg font-semibold">
          {question.text}
        </h3>
        <span className="text-sm text-muted-foreground">
          {copy.answered(summary.answered, results.respondents.length)}
        </span>
      </div>

      {!onlyDiscuss && scored && (
        <div className="flex flex-wrap gap-6">
          {summary.average !== null && (
            <div className="flex flex-col">
              <span className="text-4xl font-bold leading-none">
                {copy.average(summary.average)}
              </span>
              <span className="text-sm text-muted-foreground">{copy.averageOf}</span>
            </div>
          )}
          <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2">
            {summary.bars.map(({ value, people }) => (
              <Bar
                key={value}
                label={scoreLabel(question.answerType, value)}
                people={people}
                total={summary.answered}
                tone={scoreBars[value] ?? ""}
                onOpen={onOpen}
              />
            ))}
          </div>
        </div>
      )}

      {!onlyDiscuss && summary.options.length > 0 && (
        <div className="flex flex-col gap-2">
          {summary.options.map(({ label, people }) => (
            <Bar
              key={label}
              label={label}
              people={people}
              total={summary.answered}
              tone="bg-foreground/60"
              onOpen={onOpen}
            />
          ))}
        </div>
      )}

      {entries.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold">{entriesLabel}</h4>
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <AnswerCard
                key={entry.answer.id}
                eventId={eventId}
                answer={entry.answer}
                heading={
                  <>
                    <NameButton person={entry} onOpen={onOpen} />
                    {scored && entry.answer.rating !== null && (
                      <ScoreChip
                        answerType={question.answerType}
                        score={entry.answer.rating}
                      />
                    )}
                  </>
                }
              >
                <p className="whitespace-pre-wrap">{entry.body}</p>
              </AnswerCard>
            ))}
          </ul>
        </div>
      )}

      {onlyDiscuss && entries.length === 0 && (
        <p className="text-sm text-muted-foreground">{copy.nothingToDiscuss}</p>
      )}
    </section>
  )
}

type ByQuestionProps = {
  eventId: string
  results: SurveyResults
  onlyDiscuss: boolean
  onOpenPerson: OpenPerson
}

/** Every question on one page, its answers laid out to compare. */
export function ByQuestion({ eventId, results, onlyDiscuss, onOpenPerson }: ByQuestionProps) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <nav
        aria-label={copy.nav}
        className="flex-[1_1_14rem] rounded-xl border border-border p-3 text-sm lg:max-w-64"
      >
        <ol className="flex flex-col gap-1">
          {results.questions.map((question) => (
            <li key={question.key}>
              <a
                href={`#${anchor(question.key)}`}
                className="block rounded-md px-2 py-1 hover:bg-muted"
              >
                {question.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex min-w-0 flex-[999_1_36rem] flex-col gap-5">
        {results.questions.map((question, index) => (
          <QuestionResults
            key={question.key}
            eventId={eventId}
            number={index + 1}
            question={question}
            results={results}
            onlyDiscuss={onlyDiscuss}
            onOpen={onOpenPerson}
          />
        ))}
      </div>
    </div>
  )
}
