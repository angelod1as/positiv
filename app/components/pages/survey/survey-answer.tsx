import { type ReactNode, useMemo, useState } from "react"
import type { LongPortableText } from "~/business/cms/content.schema"
import type { PostEventSurvey } from "~/business/cms/post-event-survey.schema"
import type { SystemCopy as SystemCopyValue } from "~/business/cms/system-copy"
import type { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { Button } from "~/components/atoms/button/button"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { buildSurveyQuestions } from "~/components/forms/custom/survey/build-survey-questions"
import type { CommitFn } from "~/components/forms/runtime/commit.types"
import { fingerprint } from "~/components/forms/runtime/fingerprint"
import type { Flow, Step } from "~/components/forms/runtime/flow.types"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { OneAtATime } from "~/components/forms/runtime/presentations/one-at-a-time"
import { surveyCopy } from "~/copy/survey"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"

const {
  root: { SURVEY_ANSWERS },
} = paths

// A colon never appears in a question key, so the save cannot be mistaken
// for a question, in the flow or in a draft restored after a refresh.
const COMMIT_STEP = ":commit"
const OPENING_STEP = ":opening"
const textStep = (id: string) => `:text:${id}`

const FORM_ID = "post-event-survey"

export type SurveyState =
  | "answer"
  | "not-found"
  | "not-open"
  | "closed"
  | "not-attended"
  | "answered"
  | "unavailable"

type Text = SystemCopyValue<keyof typeof surveySystemCopyPage.fallback>

type SurveyAnswerProps = {
  state: SurveyState
  eventId: string
  eventTitle: string | null
  profileId: string | null
  survey: PostEventSurvey | null
  text: Text
  commit: CommitFn
}

const REFUSAL_TEXT = {
  "not-found": "notFound",
  "not-open": "notOpen",
  closed: "closed",
  "not-attended": "notAttended",
  answered: "answered",
  unavailable: "unavailable",
} as const satisfies Record<Exclude<SurveyState, "answer">, keyof Text>

// Drawn like the Studio's Callout section. An answered survey is good news;
// every other refusal asks the person to wait or look elsewhere.
const REFUSAL_CALLOUT = "rounded-xl border-2 p-5"
const ANSWERED_COLOR = "border-green bg-green/10"
const REFUSAL_COLOR = "border-yellow bg-yellow/10"

// Text the Editor writes around the questions: the opening and the text
// blocks, each read on a screen of its own.
const SurveyText = ({
  title,
  body,
}: {
  title?: string
  body?: LongPortableText
}) => (
  <div className="text-content">
    {title ? <h2 className="text-2xl font-bold">{title}</h2> : null}
    {body ? <LongRichText value={body} bareLists /> : null}
  </div>
)

type SurveyScreen = { id: string; content?: ReactNode }

// The screens in the order the Editor gave: the opening, then each question
// and text block where it sits in the list.
function surveyScreens(survey: PostEventSurvey | null): SurveyScreen[] {
  if (!survey) return []
  const opening = survey.opening
    ? [{ id: OPENING_STEP, content: <SurveyText {...survey.opening} /> }]
    : []
  return [
    ...opening,
    ...survey.items.map((item) =>
      item.kind === "question"
        ? { id: item.question.key }
        : { id: textStep(item.id), content: <SurveyText {...item} /> },
    ),
  ]
}

function buildSurveyFlow(screens: SurveyScreen[], commit: CommitFn): Flow {
  const ids = screens.map(({ id }) => id)
  const steps: Record<string, Step> = Object.fromEntries(
    screens.map(({ id, content }) => [
      id,
      (content === undefined
        ? { kind: "question", id }
        : { kind: "content", render: content }) satisfies Step,
    ]),
  )
  steps[COMMIT_STEP] = { kind: "commit", run: commit }

  return {
    start: ids[0] ?? COMMIT_STEP,
    steps,
    next: (current) =>
      current === COMMIT_STEP
        ? "done"
        : (ids[ids.indexOf(current) + 1] ?? COMMIT_STEP),
  }
}

export const SurveyAnswer = ({
  state,
  eventId,
  eventTitle,
  profileId,
  survey,
  text,
  commit,
}: SurveyAnswerProps) => {
  const [sent, setSent] = useState(false)
  const [stepId, setStepId] = useState<string | null>(null)
  const questions = survey?.questions

  // A question's supporting text is drawn under it, never answered.
  const runtimeQuestions = useMemo(() => {
    const descriptions = new Map(
      (questions ?? []).map(({ key, description }) => [key, description]),
    )
    return buildSurveyQuestions(questions ?? []).map((question) => {
      const description = descriptions.get(question.id)
      return description
        ? {
            ...question,
            description: <LongRichText value={description} bareLists />,
          }
        : question
    })
  }, [questions])

  const screens = useMemo(() => surveyScreens(survey), [survey])

  const flow = useMemo(
    () => buildSurveyFlow(screens, commit),
    [screens, commit],
  )

  // A draft belongs to one person, one party and the survey as it was asked.
  // The supporting text is read, never answered, so an edit to it keeps it.
  const draftScope = `${profileId}:${eventId}:${fingerprint(
    (questions ?? []).map(({ description: _, ...asked }) => asked),
  )}`

  const currentId = stepId ?? flow.start
  const continueLabel =
    currentId === OPENING_STEP
      ? surveyCopy.start
      : currentId === screens.at(-1)?.id
        ? surveyCopy.send
        : undefined

  return (
    <>
      {eventTitle ? <h1>{eventTitle}</h1> : null}

      {state === "not-found" ? null : (
        <SystemCopy value={text.groupNotice} />
      )}

      {sent ? (
        <div role="status">
          <SystemCopy value={text.sent} />
        </div>
      ) : state === "answer" && questions ? (
        <FormRunner
          key={draftScope}
          questions={runtimeQuestions}
          flow={flow}
          presentation={OneAtATime}
          persistence={{
            formId: FORM_ID,
            scopeId: draftScope,
            storage: "local",
          }}
          continueLabel={continueLabel}
          pendingLabel={surveyCopy.sending}
          onStepChange={(id) => setStepId(id)}
          onDone={() => setSent(true)}
        />
      ) : (
        <div
          role="note"
          className={cn(
            REFUSAL_CALLOUT,
            state === "answered" ? ANSWERED_COLOR : REFUSAL_COLOR,
          )}
        >
          <SystemCopy
            value={
              text[REFUSAL_TEXT[state === "answer" ? "unavailable" : state]]
            }
          />
        </div>
      )}

      {sent || state === "answered" ? (
        <Button variant="outline" to={SURVEY_ANSWERS(eventId)}>
          {surveyCopy.answers.view}
        </Button>
      ) : null}
    </>
  )
}
