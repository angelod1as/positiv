import { useEffect, useMemo, useState } from "react"
import type { SystemCopy as SystemCopyValue } from "~/business/cms/system-copy"
import type { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { buildLikertFlow } from "~/components/forms/custom/likert/build-likert-flow"
import { buildLikertQuestions } from "~/components/forms/custom/likert/build-likert-questions"
import { LikertKeyboardHelp } from "~/components/forms/custom/likert/likert-keyboard-help"
import { LikertOneAtATime } from "~/components/forms/custom/likert/likert-one-at-a-time"
import {
  clearLikertOrder,
  likertOrder,
  readLikertOrder,
  writeLikertOrder,
} from "~/components/forms/custom/likert/likert-order"
import { likertSchema } from "~/components/forms/runtime/likert"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import {
  readRuntimeState,
  runtimeStorageKey,
} from "~/components/forms/runtime/persistence"
import type { Answers } from "~/components/forms/runtime/question.types"
import { Skeleton } from "~/components/ui/skeleton"
import { likertPageCopy as copy } from "~/copy/account"
import type { CommitResult } from "~types/forms/commit.types"

type Statement = { key: string; text: string }

type LikertAnswerProps = {
  statements: Statement[] | null
  profileId: string
  eventId: string | null
  text: SystemCopyValue<keyof typeof likertSystemCopyPage.fallback>
  commit: (answers: Answers) => Promise<CommitResult>
  onSent: () => void
}

function fingerprint(statements: Statement[]): string {
  let hash = 5381
  for (const char of JSON.stringify(statements)) {
    hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0
  }
  return (hash >>> 0).toString(36)
}

const FORM_ID = "likert"

export const LikertAnswer = ({
  statements,
  profileId,
  eventId,
  text,
  commit,
  onSent,
}: LikertAnswerProps) => {
  // A draft kept against other statements, or other wording, would save
  // answers to questions the person was never asked.
  const draftScope = useMemo(
    () => `${profileId}:${fingerprint(statements ?? [])}`,
    [profileId, statements],
  )

  // Drawn in the browser, where the run is kept, so the server renders no order.
  const [order, setOrder] = useState<string[] | null>(null)

  const [isLeaving, setIsLeaving] = useState(false)

  useEffect(() => {
    if (!statements) return

    const draft = readRuntimeState(
      runtimeStorageKey(FORM_ID, draftScope),
      "local",
    )
    const next = likertOrder(
      statements.map((statement) => statement.key),
      readLikertOrder(draftScope),
      // Answered means a point picked: a comment alone leaves it waiting.
      new Set(
        Object.entries(draft?.answers ?? {})
          .filter(([, answer]) => likertSchema.safeParse(answer).success)
          .map(([key]) => key),
      ),
    )

    writeLikertOrder(draftScope, next)
    setOrder(next)
  }, [statements, draftScope])

  const questions = useMemo(() => {
    if (!statements || !order) return []

    const byKey = new Map(
      statements.map((statement) => [statement.key, statement]),
    )
    return buildLikertQuestions(order.flatMap((key) => byKey.get(key) ?? []))
  }, [statements, order])

  const flow = useMemo(
    () => buildLikertFlow(questions, commit),
    [questions, commit],
  )

  return (
    <>
      <h1>
        <SystemCopy inline value={text.title} />
      </h1>

      {eventId ? <SystemCopy value={text.beforeApplying} /> : null}

      {statements ? (
        <>
          <div className="text-content">
            <SystemCopy value={text.answerIntro} />
          </div>
          <p className="hidden pointer-fine:block">
            <LikertKeyboardHelp />
          </p>
          {order ? (
            <FormRunner
              key={draftScope}
              questions={questions}
              flow={flow}
              presentation={LikertOneAtATime}
              persistence={{
                formId: FORM_ID,
                scopeId: draftScope,
                storage: "local",
                resume: "first-unanswered",
              }}
              pendingLabel={copy.sending}
              onDone={() => {
                clearLikertOrder(draftScope)
                setIsLeaving(true)
                onSent()
              }}
            />
          ) : (
            <div className="flex flex-col gap-8" aria-busy="true">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          )}
          <div role="status">
            {isLeaving ? (
              <Button className="w-full" disabled>
                {copy.sending}
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <SystemCopy value={text.unavailable} />
      )}
    </>
  )
}
