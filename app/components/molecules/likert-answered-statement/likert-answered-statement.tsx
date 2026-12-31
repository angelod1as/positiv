import type { ReactNode } from "react"
import { ReplayHidden } from "~/components/atoms/replay-hidden/replay-hidden"
import { LikertAnswerScale } from "~/components/molecules/likert-answer-scale/likert-answer-scale"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"
import { cn } from "~/lib/utils"

type LikertAnsweredStatementProps = {
  number: number
  statementText: string
  answer: number
  comment: string | null
  commentLabel: string
  /** Drawn beside the number, such as a button that edits the answer. */
  action?: ReactNode
  className?: string
}

export function LikertAnsweredStatement({
  number,
  statementText,
  answer,
  comment,
  commentLabel,
  action,
  className,
}: LikertAnsweredStatementProps) {
  // Under the new design a quiet card: the card color, no thin grey border.
  const newDesign = useNewDesignContext()

  return (
    <li
      className={cn(
        "flex flex-col gap-3 p-4",
        newDesign ? "rounded-card bg-card text-ink" : "rounded-lg border",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold text-muted-foreground">
          {number}
        </span>
        {action}
      </div>
      <p className="font-semibold">{statementText}</p>
      {comment ? (
        <div className="border-l-2 pl-3 text-sm text-muted-foreground">
          <p className="sr-only">{commentLabel}</p>
          <ReplayHidden>
            <p>{comment}</p>
          </ReplayHidden>
        </div>
      ) : null}
      <ReplayHidden className="mt-auto">
        <LikertAnswerScale answer={answer} />
      </ReplayHidden>
    </li>
  )
}
