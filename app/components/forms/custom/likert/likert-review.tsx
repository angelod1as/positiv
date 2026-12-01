import { Pencil } from "lucide-react"
import { useEffect, useRef } from "react"
import { Button } from "~/components/atoms/button/button"
import { Error } from "~/components/forms/base/error"
import {
  LIKERT_CHOICES,
  type LikertAnswer,
} from "~/components/forms/runtime/likert"
import type { PresentationProps } from "~/components/forms/runtime/presentations/presentation.types"
import { LikertAnswerScale } from "~/components/molecules/likert-answer-scale/likert-answer-scale"
import { likertCopy } from "~/copy/forms"

type LikertReviewProps = Pick<
  PresentationProps,
  | "questions"
  | "answers"
  | "formError"
  | "isBusy"
  | "onContinue"
  | "onRevisit"
  | "pendingLabel"
> & {
  /** Where focus lands as the review arrives; none leaves it where it is. */
  focusOn: "heading" | { questionId: string } | null
}

/**
 * Every statement with the answer given, before anything is sent. A card opens
 * its statement again; the button above and below the list sends.
 */
export function LikertReview({
  questions,
  answers,
  formError,
  isBusy,
  onContinue,
  onRevisit,
  pendingLabel,
  focusOn,
}: LikertReviewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const focusedRef = useRef(false)
  // Read as the review arrives, not watched.
  const arrivalFocusRef = useRef(focusOn)

  // Once, as the review arrives — but a disabled card cannot take focus, so
  // the arrival waits for the advance that brought it here to settle.
  useEffect(() => {
    if (focusedRef.current || isBusy) return
    focusedRef.current = true

    const target = arrivalFocusRef.current
    if (!target) return

    const card =
      target === "heading"
        ? null
        : listRef.current?.querySelector<HTMLElement>(
            `[data-question-id="${CSS.escape(target.questionId)}"]`,
          )
    ;(card ?? headingRef.current)?.focus()
  }, [isBusy])

  const confirm = (
    <Button type="submit" className="w-full" disabled={isBusy}>
      {isBusy ? pendingLabel : likertCopy.review.confirm}
    </Button>
  )

  return (
    <form
      className="flex flex-col gap-6 wrap-anywhere"
      onSubmit={(event) => {
        event.preventDefault()
        onContinue()
      }}
    >
      <div className="flex flex-col gap-2">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-bold outline-none"
        >
          {likertCopy.review.title}
        </h2>
        <p className="text-muted-foreground">{likertCopy.review.intro}</p>
      </div>

      {confirm}

      <ol ref={listRef} className="flex flex-col gap-3 pl-0">
        {questions.map((question) => {
          const answer = answers[question.id] as
            | Partial<LikertAnswer>
            | undefined
          const point = answer?.choice
            ? LIKERT_CHOICES.indexOf(answer.choice) + 1
            : 0
          const theme =
            question.input.kind === "likert" ? question.input.theme : undefined

          return (
            <li
              key={question.id}
              className="relative flex flex-col gap-3 rounded-lg border p-4 transition-colors hover:bg-muted"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  {theme ? (
                    <p className="text-xs font-medium text-muted-foreground uppercase">
                      {theme}
                    </p>
                  ) : null}
                  <p className="font-semibold">{question.prompt}</p>
                </div>

                {/* Stretched over the card, so the whole card opens the statement. */}
                <button
                  type="button"
                  data-question-id={question.id}
                  aria-label={likertCopy.review.editLabel(question.prompt)}
                  disabled={isBusy}
                  onClick={() => onRevisit(question.id)}
                  className="flex shrink-0 items-center gap-1 rounded-md text-sm text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring disabled:opacity-50"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  {likertCopy.review.edit}
                </button>
              </div>

              <LikertAnswerScale answer={point} />

              {answer?.comment ? (
                <div className="border-l-2 pl-3 text-sm text-muted-foreground">
                  <p className="sr-only">{likertCopy.review.commentLabel}</p>
                  <p className="whitespace-pre-line">{answer.comment}</p>
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>

      {formError ? <Error role="alert">{formError}</Error> : null}

      {confirm}
    </form>
  )
}
