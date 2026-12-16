import userEvent from "@testing-library/user-event"
import { createRoutesStub } from "react-router"
import { toast } from "sonner"
import { describe, expect, it, vi } from "vitest"
import type { SurveyResponse as SurveyResponseData } from "~/business/survey/survey-results.server"
import { render, screen, waitFor, within } from "~/test/test-utils"
import { SurveyResponse } from "./survey-response"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

const response: SurveyResponseData = {
  name: "Ana",
  submittedAt: new Date("2026-12-11T13:00:00.000Z"),
  answers: [
    {
      id: "a-rating",
      questionText: "Que nota você dá para a festa?",
      answerType: "rating",
      rating: 5,
      choiceLabels: null,
      text: null,
      comment: "Linda do começo ao fim, e o bar estava ótimo.",
      discuss: false,
    },
    {
      id: "a-likert",
      questionText: "Me senti segura.",
      answerType: "likert",
      rating: 2,
      choiceLabels: null,
      text: null,
      comment: null,
      discuss: true,
    },
    {
      id: "a-multiple",
      questionText: "Como você soube da festa?",
      answerType: "multiple",
      rating: null,
      choiceLabels: ["Amigos", "Instagram"],
      text: null,
      comment: null,
      discuss: false,
    },
    {
      id: "a-text",
      questionText: "Alguma sugestão?",
      answerType: "text",
      rating: null,
      choiceLabels: null,
      text: "Mais água no bar.",
      comment: null,
      discuss: false,
    },
  ],
}

const renderPage = (
  action = vi.fn(async (_formData: FormData) => ({ ok: true })),
) => {
  const Stub = createRoutesStub([
    {
      path: "/admin/eventos/:eventId/pesquisa/:profileId",
      Component: () => <SurveyResponse eventId={eventId} response={response} />,
      action: async ({ request }) => action(await request.formData()),
    },
  ])

  render(
    <Stub
      initialEntries={[
        `/admin/eventos/${eventId}/pesquisa/11111111-1111-4111-8111-111111111111`,
      ]}
    />,
  )

  return action
}

const answerCard = async (question: string) => {
  const heading = await screen.findByRole("heading", { name: question })
  const card = heading.closest("li")
  if (!card) throw new Error(`No card for ${question}`)
  return within(card)
}

describe("SurveyResponse", () => {
  it("names the person and links back to the event's survey tab", async () => {
    renderPage()

    expect(
      await screen.findByRole("heading", { name: "Respostas de Ana" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Voltar para a pesquisa da festa" }),
    ).toHaveAttribute("href", `/admin/eventos/${eventId}?aba=pesquisa`)
  })

  it("shows every answer with the question the person saw, in full", async () => {
    renderPage()

    const rating = await answerCard("Que nota você dá para a festa?")
    expect(rating.getByText("5 de 5 (Excelente)")).toBeInTheDocument()
    expect(
      rating.getByText("Linda do começo ao fim, e o bar estava ótimo."),
    ).toBeInTheDocument()

    const likert = await answerCard("Me senti segura.")
    expect(likert.getByText("Discordo")).toBeInTheDocument()

    const multiple = await answerCard("Como você soube da festa?")
    expect(multiple.getByText("Amigos")).toBeInTheDocument()
    expect(multiple.getByText("Instagram")).toBeInTheDocument()

    const text = await answerCard("Alguma sugestão?")
    expect(text.getByText("Mais água no bar.")).toBeInTheDocument()
  })

  it("shows which answers are marked to discuss", async () => {
    renderPage()

    const marked = await answerCard("Me senti segura.")
    expect(
      marked.getByRole("button", { name: "Discutir" }),
    ).toHaveAttribute("aria-pressed", "true")
    expect(marked.getByText("Para discutir")).toBeInTheDocument()

    const unmarked = await answerCard("Alguma sugestão?")
    expect(
      unmarked.getByRole("button", { name: "Discutir" }),
    ).toHaveAttribute("aria-pressed", "false")
    expect(unmarked.queryByText("Para discutir")).not.toBeInTheDocument()
  })

  it("marks and unmarks an answer to discuss", async () => {
    const user = userEvent.setup()
    const action = renderPage()

    const card = await answerCard("Alguma sugestão?")
    await user.click(card.getByRole("button", { name: "Discutir" }))

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1))
    const [[marked]] = action.mock.calls as [[FormData]]
    expect(Object.fromEntries(marked)).toEqual({
      intent: "discuss",
      answerId: "a-text",
      discuss: "true",
    })

    const likert = await answerCard("Me senti segura.")
    await user.click(likert.getByRole("button", { name: "Discutir" }))

    await waitFor(() => expect(action).toHaveBeenCalledTimes(2))
    const [, [unmarked]] = action.mock.calls as [[FormData], [FormData]]
    expect(Object.fromEntries(unmarked)).toEqual({
      intent: "discuss",
      answerId: "a-likert",
      discuss: "false",
    })
  })

  it("says so when the mark could not be saved", async () => {
    const user = userEvent.setup()
    renderPage(vi.fn(async (_formData: FormData) => ({ ok: false })))

    const card = await answerCard("Alguma sugestão?")
    await user.click(card.getByRole("button", { name: "Discutir" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar a marcação. Tente de novo.",
      ),
    )
    expect(card.getByRole("button", { name: "Discutir" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
  })
})
