import { LikertAnswerScale } from "~/components/molecules/likert-answer-scale/likert-answer-scale"

type LikertAnsweredStatementProps = {
  statementText: string
  answer: number
  comment: string | null
  commentLabel: string
}

export function LikertAnsweredStatement({
  statementText,
  answer,
  comment,
  commentLabel,
}: LikertAnsweredStatementProps) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border p-4">
      <p className="font-semibold">{statementText}</p>
      <LikertAnswerScale answer={answer} />
      {comment ? (
        <div className="border-l-2 pl-3 text-sm text-muted-foreground">
          <p className="sr-only">{commentLabel}</p>
          <p className="whitespace-pre-line">{comment}</p>
        </div>
      ) : null}
    </li>
  )
}
