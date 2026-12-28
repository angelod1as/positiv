import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { zod } from "~/lib/helpers/zod"
import type { Question } from "../question.types"
import { renderQuestion } from "../render-question"
import { QuestionField } from "./question-field"

const field = (question: Question) =>
  render(
    <QuestionField
      question={question}
      value={undefined}
      error={undefined}
      onAnswer={vi.fn()}
      renderQuestion={renderQuestion}
    />,
  )

describe("QuestionField", () => {
  it("shows the help text of a question it labels itself", () => {
    field({
      id: "cidade",
      prompt: "Onde você mora?",
      help: "A cidade basta",
      input: { kind: "text" },
      schema: zod.string(),
    })

    expect(screen.getByText("A cidade basta")).toBeVisible()
  })

  it("shows the help text of a question that draws its own prompt", () => {
    // A boolean carries its prompt beside the box, and the explanation under
    // it is what tells someone what they are agreeing to.
    field({
      id: "mktEmails",
      prompt: "Aceito receber e-mails sobre a Positiv",
      help: "Falamos de outros eventos e parcerias",
      input: { kind: "boolean" },
      schema: zod.boolean(),
    })

    expect(
      screen.getByText("Falamos de outros eventos e parcerias"),
    ).toBeVisible()
  })

  it("names the box once", () => {
    field({
      id: "agree",
      prompt: "Li tudo e estou de acordo!",
      input: { kind: "boolean" },
      schema: zod.boolean(),
    })

    expect(
      screen.getAllByText("Li tudo e estou de acordo!"),
    ).toHaveLength(1)
  })

  it("names a Likert statement's scale with the statement", () => {
    field({
      id: "ciume",
      prompt: "Sinto ciúme com facilidade.",
      input: { kind: "likert" },
      schema: zod.unknown(),
    })

    expect(
      screen.getByRole("radiogroup", { name: "Sinto ciúme com facilidade." }),
    ).toBeInTheDocument()
  })

  it("names a Likert statement's theme above the statement", () => {
    field({
      id: "ciume",
      prompt: "Sinto ciúme com facilidade.",
      input: { kind: "likert", theme: "Ciúme" },
      schema: zod.unknown(),
    })

    const theme = screen.getByText("Ciúme")
    const statement = screen.getByText("Sinto ciúme com facilidade.")

    expect(
      theme.compareDocumentPosition(statement) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it("names a rating's scale with the question", () => {
    field({
      id: "festa",
      prompt: "Como foi a festa?",
      input: { kind: "rating" },
      schema: zod.unknown(),
    })

    expect(
      screen.getByRole("radiogroup", { name: "Como foi a festa?" }),
    ).toBeInTheDocument()
  })

  it("names a year with the question", () => {
    field({
      id: "desde",
      prompt: "Desde quando você vive a não-monogamia?",
      input: { kind: "year" },
      schema: zod.unknown(),
    })

    expect(
      screen.getByRole("group", {
        name: "Desde quando você vive a não-monogamia?",
      }),
    ).toBeInTheDocument()
  })

  // Umami's replays show the platform being used, not what a person answered:
  // the control is left out of the replay, the question stays readable.
  it("keeps the answer out of Umami's replays and the question in", () => {
    field({
      id: "genero",
      prompt: "Gênero",
      help: "Pode marcar mais de um",
      input: {
        kind: "chips",
        options: [
          { label: "Homem cis", value: "homem-cis" },
          { label: "Mulher cis", value: "mulher-cis" },
        ],
      },
      schema: zod.unknown(),
    })

    expect(
      screen.getByRole("button", { name: "Homem cis" }).closest("[data-umami-block]"),
    ).not.toBeNull()
    expect(screen.getByText("Gênero").closest("[data-umami-block]")).toBeNull()
    expect(
      screen.getByText("Pode marcar mais de um").closest("[data-umami-block]"),
    ).toBeNull()
  })
})
