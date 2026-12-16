import { useMemo, useState } from "react"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import type { SystemCopy as SystemCopyValue } from "~/business/cms/system-copy"
import type { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { buildSurveyQuestions } from "~/components/forms/custom/survey/build-survey-questions"
import type { CommitFn } from "~/components/forms/runtime/commit.types"
import { fingerprint } from "~/components/forms/runtime/fingerprint"
import type { Flow, Step } from "~/components/forms/runtime/flow.types"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { OneAtATime } from "~/components/forms/runtime/presentations/one-at-a-time"
import { surveyCopy } from "~/copy/survey"
import { cn } from "~/lib/utils"

// A colon never appears in a question key, so the save cannot be mistaken
// for a question, in the flow or in a draft restored after a refresh.
const COMMIT_STEP = ":commit"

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
  questions: SurveyQuestion[] | null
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

function buildSurveyFlow(ids: string[], commit: CommitFn): Flow {
  const steps: Record<string, Step> = Object.fromEntries(
    ids.map((id) => [id, { kind: "question", id } satisfies Step]),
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
  questions,
  text,
  commit,
}: SurveyAnswerProps) => {
  const [sent, setSent] = useState(false)
  const [stepId, setStepId] = useState<string | null>(null)

  const runtimeQuestions = useMemo(
    () => buildSurveyQuestions(questions ?? []),
    [questions],
  )
  const ids = runtimeQuestions.map((question) => question.id)

  const flow = useMemo(
    () => buildSurveyFlow(runtimeQuestions.map(({ id }) => id), commit),
    [runtimeQuestions, commit],
  )

  // A draft belongs to one person, one party and the survey as it was asked.
  const draftScope = `${profileId}:${eventId}:${fingerprint(questions ?? [])}`

  const lastId = ids.at(-1)
  const onLast = (stepId ?? flow.start) === lastId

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
        <>
          <div className="text-content">
            <SystemCopy value={text.intro} />
          </div>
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
            continueLabel={onLast ? surveyCopy.send : undefined}
            pendingLabel={surveyCopy.sending}
            onStepChange={(id) => setStepId(id)}
            onDone={() => setSent(true)}
          />
        </>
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
    </>
  )
}
