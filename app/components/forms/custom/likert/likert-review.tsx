import { Pencil } from "lucide-react"
import { useEffect, useRef } from "react"
import { Button } from "~/components/atoms/button/button"
import { Button as NewDesignButton } from "~/components/design/button"
import { Error } from "~/components/forms/base/error"
import {
  LIKERT_CHOICES,
  type LikertAnswer,
} from "~/components/forms/runtime/likert"
import type { PresentationProps } from "~/components/forms/runtime/presentations/presentation.types"
import { LikertAnsweredGrid } from "~/components/molecules/likert-answered-grid/likert-answered-grid"
import { LikertAnsweredStatement } from "~/components/molecules/likert-answered-statement/likert-answered-statement"
import { likertCopy } from "~/copy/forms"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"
import { cn } from "~/lib/utils"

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
  const newDesign = useNewDesignContext()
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

  const confirm = newDesign ? (
    <NewDesignButton type="submit" className="w-full" disabled={isBusy}>
      {isBusy ? pendingLabel : likertCopy.review.confirm}
    </NewDesignButton>
  ) : (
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
          className={newDesign ? "outline-none" : "text-2xl font-bold outline-none"}
        >
          {likertCopy.review.title}
        </h2>
        <p className={newDesign ? "text-support text-soft" : "text-muted-foreground"}>
          {likertCopy.review.intro}
        </p>
      </div>

      {confirm}

      <LikertAnsweredGrid ref={listRef} breakOut>
        {questions.map((question, index) => {
          const answer = answers[question.id] as
            | Partial<LikertAnswer>
            | undefined
          const point = answer?.choice
            ? LIKERT_CHOICES.indexOf(answer.choice) + 1
            : 0
          return (
            <LikertAnsweredStatement
              key={question.id}
              number={index + 1}
              statementText={question.prompt}
              answer={point}
              comment={answer?.comment ?? null}
              commentLabel={likertCopy.review.commentLabel}
              className={
                newDesign
                  ? "relative outline-2 outline-transparent motion-safe:transition-[outline-color] has-[button:hover]:outline-acc"
                  : "relative transition-colors hover:bg-muted"
              }
              action={
                // Stretched over the card, so the whole card opens the statement.
                <button
                  type="button"
                  data-question-id={question.id}
                  aria-label={likertCopy.review.editLabel(question.prompt)}
                  disabled={isBusy}
                  onClick={() => onRevisit(question.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1 outline-none after:absolute after:inset-0 disabled:opacity-50",
                    newDesign
                      ? "cursor-pointer text-support font-bold text-ink underline after:rounded-card focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-acc"
                      : "rounded-md text-sm text-muted-foreground after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring",
                  )}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  {likertCopy.review.edit}
                </button>
              }
            />
          )
        })}
      </LikertAnsweredGrid>

      {formError ? (
        newDesign ? (
          <p role="alert" className="text-support font-bold text-danger">
            {formError}
          </p>
        ) : (
          <Error role="alert">{formError}</Error>
        )
      ) : null}

      {confirm}
    </form>
  )
}
