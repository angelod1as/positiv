import type { ReactNode } from "react"
import { LikertAnswerScale } from "~/components/molecules/likert-answer-scale/likert-answer-scale"
import { cn } from "~/lib/utils"

type LikertAnsweredStatementProps = {
  statementText: string
  answer: number
  comment: string | null
  commentLabel: string
  /** Drawn beside the statement, such as a button that edits the answer. */
  action?: ReactNode
  className?: string
}

export function LikertAnsweredStatement({
  statementText,
  answer,
  comment,
  commentLabel,
  action,
  className,
}: LikertAnsweredStatementProps) {
  return (
    <li className={cn("flex flex-col gap-3 rounded-lg border p-4", className)}>
      {action ? (
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">{statementText}</p>
          {action}
        </div>
      ) : (
        <p className="font-semibold">{statementText}</p>
      )}
      <LikertAnswerScale answer={answer} />
      {comment ? (
        <div className="border-l-2 pl-3 text-sm text-muted-foreground">
          <p className="sr-only">{commentLabel}</p>
          <p>{comment}</p>
        </div>
      ) : null}
    </li>
  )
}
