import type { OwnSurveyAnswer } from "~/business/survey/survey-submissions.server"
import { ReplayHidden } from "~/components/atoms/replay-hidden/replay-hidden"
import { LikertAnswerScale } from "~/components/molecules/likert-answer-scale/likert-answer-scale"
import { surveyCopy } from "~/copy/survey"

const copy = surveyCopy.answers

function AnswerValue({ answer }: { answer: OwnSurveyAnswer }) {
  if (answer.rating !== null) {
    return answer.answerType === "likert" ? (
      <LikertAnswerScale answer={answer.rating} />
    ) : (
      <span className="inline-block w-fit rounded-full bg-muted px-3 py-1 text-sm font-semibold">
        {copy.rating(answer.rating)}
      </span>
    )
  }
  if (answer.choiceLabels?.length) {
    return (
      <ul className="mb-0">
        {answer.choiceLabels.map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
    )
  }
  if (answer.text) return <p className="whitespace-pre-wrap">{answer.text}</p>
  return null
}

type SurveyAnsweredQuestionProps = {
  number: number
  answer: OwnSurveyAnswer
}

/** One question of the survey as the person saw it, with what they sent. */
export function SurveyAnsweredQuestion({
  number,
  answer,
}: SurveyAnsweredQuestionProps) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border p-4">
      <span className="text-sm font-semibold text-muted-foreground">
        {number}
      </span>
      <p className="font-semibold">{answer.questionText}</p>
      <ReplayHidden>
        <AnswerValue answer={answer} />
      </ReplayHidden>
      {answer.comment ? (
        <div className="border-l-2 pl-3 text-sm text-muted-foreground">
          <p className="sr-only">{copy.commentLabel}</p>
          <ReplayHidden>
            <p className="whitespace-pre-wrap">{answer.comment}</p>
          </ReplayHidden>
        </div>
      ) : null}
    </li>
  )
}
