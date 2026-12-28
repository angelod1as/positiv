import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { OwnSurveyAnswer } from "~/business/survey/survey-submissions.server"
import { SurveyAnsweredQuestion } from "./survey-answered-question"

const renderAnswer = (answer: Partial<OwnSurveyAnswer>) =>
  render(
    <ol>
      <SurveyAnsweredQuestion
        number={1}
        answer={{
          questionText: "O que mais te marcou?",
          answerType: "text",
          rating: null,
          choiceLabels: null,
          text: null,
          comment: null,
          ...answer,
        }}
      />
    </ol>,
  )

describe("SurveyAnsweredQuestion in Umami's replays", () => {
  it("keeps a written answer and its comment out of the replay, the question in", () => {
    renderAnswer({ text: "A roda de conversa.", comment: "E a música." })

    expect(
      screen.getByText("A roda de conversa.").closest("[data-umami-block]"),
    ).not.toBeNull()
    expect(
      screen.getByText("E a música.").closest("[data-umami-block]"),
    ).not.toBeNull()
    expect(
      screen.getByText("O que mais te marcou?").closest("[data-umami-block]"),
    ).toBeNull()
  })

  it("keeps the chosen alternatives out of the replay", () => {
    renderAnswer({ answerType: "multiple", choiceLabels: ["Música", "Comida"] })

    expect(screen.getByText("Música").closest("[data-umami-block]")).not.toBeNull()
  })
})
