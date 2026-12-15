import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import type { SurveyAnswerInput } from "~/business/survey/survey-answers"
import { LIKERT_CHOICES } from "~/components/forms/runtime/likert"
import type { Answers } from "~/components/forms/runtime/question.types"

type Commented = {
  score?: unknown
  choice?: unknown
  choices?: unknown
  comment?: unknown
}

const asObject = (value: unknown): Commented =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Commented)
    : {}

const asText = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : undefined

const asKeys = (value: unknown) =>
  Array.isArray(value) && value.length > 0
    ? value.filter((key): key is string => typeof key === "string")
    : undefined

function valueOf(
  question: SurveyQuestion,
  answer: unknown,
): Omit<SurveyAnswerInput, "questionKey" | "comment"> {
  const commented = asObject(answer)

  switch (question.answerType) {
    case "rating":
      return typeof commented.score === "number"
        ? { rating: commented.score }
        : {}
    case "likert": {
      // The five points, in order, are the scores 1 to 5.
      const index = LIKERT_CHOICES.indexOf(
        commented.choice as (typeof LIKERT_CHOICES)[number],
      )
      return index === -1 ? {} : { rating: index + 1 }
    }
    case "single": {
      const choice = asText(typeof answer === "string" ? answer : commented.choice)
      return choice ? { choiceKeys: [choice] } : {}
    }
    case "multiple": {
      const keys = asKeys(Array.isArray(answer) ? answer : commented.choices)
      return keys ? { choiceKeys: keys } : {}
    }
    case "text": {
      const text = asText(answer)
      return text ? { text } : {}
    }
  }
}

/**
 * What the runtime collected, in the shape the survey is saved in: one entry
 * per question touched, in the survey's order. Whether it is enough is for
 * the save to decide, against the survey as it is then.
 */
export function toSurveyAnswers(
  questions: readonly SurveyQuestion[],
  answers: Answers,
): SurveyAnswerInput[] {
  return questions.flatMap((question) => {
    const answer = answers[question.key]
    const value = valueOf(question, answer)
    const comment = asText(asObject(answer).comment)

    if (Object.keys(value).length === 0 && comment === undefined) return []

    return [
      {
        questionKey: question.key,
        ...value,
        ...(comment === undefined ? {} : { comment }),
      },
    ]
  })
}
