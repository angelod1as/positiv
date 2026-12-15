import { describe, expect, it } from "vitest"
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
import { checkSurveyAnswers } from "./survey-answers"

const rating: SurveyQuestion = {
  key: "nota-geral",
  text: "Que nota você dá para a festa?",
  required: true,
  answerType: "rating",
  hasComment: true,
  commentRequired: false,
}

const likert: SurveyQuestion = {
  key: "me-senti-seguro",
  text: "Me senti em segurança.",
  required: false,
  answerType: "likert",
  hasComment: false,
  commentRequired: false,
}

const single: SurveyQuestion = {
  key: "como-soube",
  text: "Como você soube da festa?",
  required: false,
  answerType: "single",
  hasComment: false,
  commentRequired: false,
  options: [
    { key: "amigos", label: "Amigos" },
    { key: "instagram", label: "Instagram" },
  ],
}

const multiple: SurveyQuestion = {
  key: "o-que-curtiu",
  text: "O que você curtiu?",
  required: false,
  answerType: "multiple",
  hasComment: true,
  commentRequired: true,
  options: [
    { key: "musica", label: "Música" },
    { key: "espaco", label: "Espaço" },
    { key: "pessoas", label: "Pessoas" },
  ],
}

const text: SurveyQuestion = {
  key: "algo-mais",
  text: "Quer dizer mais alguma coisa?",
  required: false,
  answerType: "text",
}

const questions = [rating, likert, single, multiple, text]

const valid = [
  { questionKey: "nota-geral", rating: 4, comment: "  Ótima  " },
  { questionKey: "me-senti-seguro", rating: 5 },
  { questionKey: "como-soube", choiceKeys: ["instagram"] },
  {
    questionKey: "o-que-curtiu",
    choiceKeys: ["musica", "pessoas"],
    comment: "Tudo",
  },
  { questionKey: "algo-mais", text: " Obrigada! " },
]

const problemsOf = (answers: unknown, survey = questions) => {
  const result = checkSurveyAnswers(survey, answers)
  return result.ok ? [] : result.problems
}

describe("checking survey answers against the current questions", () => {
  it("turns valid answers into rows, in the survey's order, with the text the person saw", () => {
    const result = checkSurveyAnswers(questions, [...valid].reverse())

    expect(result).toEqual({
      ok: true,
      rows: [
        {
          position: 0,
          questionKey: "nota-geral",
          questionText: "Que nota você dá para a festa?",
          answerType: "rating",
          rating: 4,
          choiceKeys: null,
          choiceLabels: null,
          text: null,
          comment: "Ótima",
        },
        {
          position: 1,
          questionKey: "me-senti-seguro",
          questionText: "Me senti em segurança.",
          answerType: "likert",
          rating: 5,
          choiceKeys: null,
          choiceLabels: null,
          text: null,
          comment: null,
        },
        {
          position: 2,
          questionKey: "como-soube",
          questionText: "Como você soube da festa?",
          answerType: "single",
          rating: null,
          choiceKeys: ["instagram"],
          choiceLabels: ["Instagram"],
          text: null,
          comment: null,
        },
        {
          position: 3,
          questionKey: "o-que-curtiu",
          questionText: "O que você curtiu?",
          answerType: "multiple",
          rating: null,
          choiceKeys: ["musica", "pessoas"],
          choiceLabels: ["Música", "Pessoas"],
          text: null,
          comment: "Tudo",
        },
        {
          position: 4,
          questionKey: "algo-mais",
          questionText: "Quer dizer mais alguma coisa?",
          answerType: "text",
          rating: null,
          choiceKeys: null,
          choiceLabels: null,
          text: "Obrigada!",
          comment: null,
        },
      ],
    })
  })

  it("leaves out a question the person skipped", () => {
    const result = checkSurveyAnswers(questions, [
      valid[0],
      valid[3],
    ])

    expect(result.ok && result.rows.map((row) => row.questionKey)).toEqual([
      "nota-geral",
      "o-que-curtiu",
    ])
  })

  it("refuses a required question left unanswered", () => {
    expect(problemsOf(valid.slice(1))).toEqual(["nota-geral: an answer is required"])
  })

  it("refuses a required comment left out, even when the answer may be skipped", () => {
    expect(
      problemsOf([valid[0], { questionKey: "o-que-curtiu", comment: "   " }]),
    ).toEqual(["o-que-curtiu: a comment is required"])
  })

  it("accepts a required comment on its own when the answer may be skipped", () => {
    expect(
      problemsOf([valid[0], { questionKey: "o-que-curtiu", comment: "Nada" }]),
    ).toEqual([])
  })

  it("refuses a comment where the question takes none", () => {
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "me-senti-seguro", rating: 3, comment: "Oi" }]),
    ).toEqual(["me-senti-seguro: this question takes no comment"])
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "algo-mais", text: "Oi", comment: "Oi" }]),
    ).toEqual(["algo-mais: this question takes no comment"])
  })

  it("refuses a score outside 1 to 5 or not whole", () => {
    for (const score of [0, 6, 2.5]) {
      expect(
        problemsOf([{ questionKey: "nota-geral", rating: score }, valid[3]]),
      ).not.toEqual([])
    }
  })

  it("refuses an answer of the wrong kind for the question", () => {
    expect(
      problemsOf([{ questionKey: "nota-geral", text: "5" }, valid[3]]),
    ).toEqual(["nota-geral: expects a score from 1 to 5"])
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "como-soube", rating: 2 }]),
    ).toEqual(["como-soube: expects choices"])
  })

  it("refuses options the question does not have", () => {
    expect(
      problemsOf([valid[0], { questionKey: "o-que-curtiu", choiceKeys: ["musica", "bebida"], comment: "x" }]),
    ).toEqual(["o-que-curtiu: unknown option bebida"])
  })

  it("takes exactly one option on a single choice and no repeats on multiple choices", () => {
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "como-soube", choiceKeys: ["amigos", "instagram"] }]),
    ).toEqual(["como-soube: expects exactly one choice"])
    expect(
      problemsOf([valid[0], { questionKey: "o-que-curtiu", choiceKeys: ["musica", "musica"], comment: "x" }]),
    ).toEqual(["o-que-curtiu: repeats an option"])
  })

  it("refuses a blank text answer to a required question", () => {
    const required = { ...text, required: true }

    expect(
      problemsOf([{ questionKey: "algo-mais", text: "   " }], [required]),
    ).toEqual(["algo-mais: an answer is required"])
  })

  it("refuses answers to questions the survey does not have, or the same question twice", () => {
    expect(
      problemsOf([...valid, { questionKey: "pergunta-velha", rating: 3 }]),
    ).toEqual(["pergunta-velha: not a question of the current survey"])
    expect(problemsOf([...valid, valid[1]])).toEqual([
      "me-senti-seguro: answered twice",
    ])
  })

  it("refuses texts and comments too long or that the database cannot store", () => {
    const long = "a".repeat(5001)

    expect(
      problemsOf([valid[0], valid[3], { questionKey: "algo-mais", text: long }]),
    ).toEqual(["answers are malformed"])
    expect(
      problemsOf([{ questionKey: "nota-geral", rating: 4, comment: long }, valid[3]]),
    ).toEqual(["answers are malformed"])
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "algo-mais", text: "a\u0000b" }]),
    ).toEqual(["answers are malformed"])
  })

  it("takes a text of up to 5000 characters", () => {
    expect(
      problemsOf([valid[0], valid[3], { questionKey: "algo-mais", text: "a".repeat(5000) }]),
    ).toEqual([])
  })

  it("refuses answers that are not shaped like answers", () => {
    expect(problemsOf("nope")).not.toEqual([])
    expect(problemsOf([{ rating: 3 }])).not.toEqual([])
  })
})
