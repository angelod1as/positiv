import { describe, expect, it } from "vitest"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { toSurveyAnswers } from "./to-survey-answers"

const base = {
  text: "?",
  required: false,
  hasComment: true,
  commentRequired: false,
}

const options = [
  { key: "a", label: "A" },
  { key: "b", label: "B" },
]

const questions = [
  { ...base, key: "rating", answerType: "rating" },
  { ...base, key: "likert", answerType: "likert" },
  { ...base, key: "single", answerType: "single", options },
  { ...base, key: "multiple", answerType: "multiple", options },
  { key: "text", text: "?", required: false, answerType: "text" },
] as SurveyQuestion[]

describe("toSurveyAnswers", () => {
  it("sends a rating's score and comment", () => {
    expect(
      toSurveyAnswers(questions, { rating: { score: 4, comment: "Boa" } }),
    ).toEqual([{ questionKey: "rating", rating: 4, comment: "Boa" }])
  })

  it("sends a Likert point as a score from 1 to 5", () => {
    expect(
      toSurveyAnswers(questions, { likert: { choice: "strongly_disagree" } }),
    ).toEqual([{ questionKey: "likert", rating: 1 }])
    expect(
      toSurveyAnswers(questions, { likert: { choice: "strongly_agree" } }),
    ).toEqual([{ questionKey: "likert", rating: 5 }])
  })

  it("sends choices by their keys, plain or with a comment", () => {
    expect(toSurveyAnswers(questions, { single: "a" })).toEqual([
      { questionKey: "single", choiceKeys: ["a"] },
    ])
    expect(
      toSurveyAnswers(questions, { single: { choice: "b", comment: "Hm" } }),
    ).toEqual([{ questionKey: "single", choiceKeys: ["b"], comment: "Hm" }])
    expect(toSurveyAnswers(questions, { multiple: ["a", "b"] })).toEqual([
      { questionKey: "multiple", choiceKeys: ["a", "b"] },
    ])
    expect(
      toSurveyAnswers(questions, {
        multiple: { choices: ["b"], comment: "Só B" },
      }),
    ).toEqual([{ questionKey: "multiple", choiceKeys: ["b"], comment: "Só B" }])
  })

  it("sends a comment left without an answer", () => {
    expect(toSurveyAnswers(questions, { likert: { comment: "Não sei" } })).toEqual(
      [{ questionKey: "likert", comment: "Não sei" }],
    )
  })

  it("sends a text answer", () => {
    expect(toSurveyAnswers(questions, { text: "Adorei" })).toEqual([
      { questionKey: "text", text: "Adorei" },
    ])
  })

  it("leaves out what was left untouched or emptied", () => {
    expect(
      toSurveyAnswers(questions, { multiple: [], text: "", single: undefined }),
    ).toEqual([])
  })

  it("follows the survey's order and ignores answers to other questions", () => {
    expect(
      toSurveyAnswers(questions, { text: "Fim", gone: "x", rating: { score: 2 } }),
    ).toEqual([
      { questionKey: "rating", rating: 2 },
      { questionKey: "text", text: "Fim" },
    ])
  })
})
