import type {
  SurveyResultAnswer,
  SurveyResultQuestion,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { likertCopy, ratingCopy } from "~/copy/forms"

const LIKERT_LABELS = Object.values(likertCopy.choices)

export const SCORES = [5, 4, 3, 2, 1] as const

export const isScore = (answerType: SurveyResultQuestion["answerType"]) =>
  answerType === "rating" || answerType === "likert"

/** A score in words: a rating's ends get a name, a likert point always does. */
export function scoreLabel(
  answerType: SurveyResultQuestion["answerType"],
  score: number,
) {
  if (answerType === "likert") return LIKERT_LABELS[score - 1] ?? String(score)
  if (score === 1) return `1 (${ratingCopy.lowest})`
  if (score === 5) return `5 (${ratingCopy.highest})`
  return String(score)
}

/** What the numbers mean, for a key above the bars. */
export function scoreLegend(answerType: SurveyResultQuestion["answerType"]) {
  const points =
    answerType === "likert"
      ? LIKERT_LABELS.map((label, index) => [index + 1, label] as const)
      : ([
          [1, ratingCopy.lowest],
          [5, ratingCopy.highest],
        ] as const)
  return points.map(([score, label]) => `${score} = ${label}`).join(" · ")
}

export type Person = { profileId: string; name: string }

export type QuestionEntry = Person & {
  answer: SurveyResultAnswer
  body: string
}

export type QuestionSummary = {
  answered: number
  average: number | null
  bars: { value: number; people: Person[] }[]
  options: { label: string; people: Person[] }[]
  entries: QuestionEntry[]
}

const answersTo = (question: SurveyResultQuestion, results: SurveyResults) =>
  results.answers.filter((answer) => answer.questionKey === question.key)

const nameOf = (results: SurveyResults) => {
  const names = new Map(
    results.respondents.map(({ profileId, name }) => [profileId, name]),
  )
  return (profileId: string) => names.get(profileId) ?? ""
}

const given = (answer: SurveyResultAnswer) =>
  answer.rating !== null ||
  (answer.choiceLabels?.length ?? 0) > 0 ||
  Boolean(answer.text)

export function averageScore(
  question: SurveyResultQuestion,
  results: SurveyResults,
) {
  const scores = answersTo(question, results).flatMap(({ rating }) =>
    rating === null ? [] : [rating],
  )
  if (scores.length === 0) return null
  const sum = scores.reduce((total, score) => total + score, 0)
  return Math.round((sum / scores.length) * 10) / 10
}

/** One question's answers, laid out to read at a glance. */
export function summarizeQuestion(
  question: SurveyResultQuestion,
  results: SurveyResults,
): QuestionSummary {
  const answers = answersTo(question, results).filter(given)
  const name = nameOf(results)
  const person = ({ profileId }: SurveyResultAnswer): Person => ({
    profileId,
    name: name(profileId),
  })

  const bars = isScore(question.answerType)
    ? SCORES.map((value) => ({
        value,
        people: answers.filter(({ rating }) => rating === value).map(person),
      }))
    : []

  const labels = [...new Set(answers.flatMap((a) => a.choiceLabels ?? []))]
  const options = labels
    .map((label) => ({
      label,
      people: answers
        .filter(({ choiceLabels }) => choiceLabels?.includes(label))
        .map(person),
    }))
    .sort((a, b) => b.people.length - a.people.length)

  // The written word: the answer itself, or the comment beside a score or a
  // choice. Low scores come first, where something went wrong.
  const entries = answersTo(question, results)
    .flatMap((answer) => {
      const body = question.answerType === "text" ? answer.text : answer.comment
      return body ? [{ ...person(answer), answer, body }] : []
    })
    .sort((a, b) => (a.answer.rating ?? 0) - (b.answer.rating ?? 0))

  return {
    answered: answers.length,
    average: averageScore(question, results),
    bars,
    options,
    entries,
  }
}

/** Every question, beside what one person answered to it. */
export function answersOf(profileId: string, results: SurveyResults) {
  return results.questions.map((question) => ({
    question,
    answer: results.answers.find(
      (answer) =>
        answer.profileId === profileId && answer.questionKey === question.key,
    ),
  }))
}
