import type { SurveyResultQuestion } from "~/business/survey/survey-results.server"
import { cn } from "~/lib/utils"
import { scoreLabel } from "./summarize"
import { scoreTones } from "./tones"

type ScoreChipProps = {
  answerType: SurveyResultQuestion["answerType"]
  score: number
  short?: boolean
}

export function ScoreChip({ answerType, score, short = false }: ScoreChipProps) {
  return (
    <span
      className={cn(
        "inline-block rounded-md px-2 py-0.5 text-sm font-semibold",
        scoreTones[score],
      )}
    >
      {short ? score : scoreLabel(answerType, score)}
    </span>
  )
}
