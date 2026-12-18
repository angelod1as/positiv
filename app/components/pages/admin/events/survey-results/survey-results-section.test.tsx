import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createRoutesStub } from "react-router"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type {
  SurveyResultAnswer,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { TooltipProvider } from "~/components/ui/tooltip"
import { SurveyResultsSection } from "./survey-results-section"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const ana = "11111111-1111-4111-8111-111111111111"
const bia = "22222222-2222-4222-8222-222222222222"

const anAnswer = (
  profileId: string,
  questionKey: string,
  fields: Partial<SurveyResultAnswer> = {},
): SurveyResultAnswer => ({
  id: `${profileId.slice(0, 8)}-${questionKey}`,
  profileId,
  questionKey,
  rating: null,
  choiceLabels: null,
  text: null,
  comment: null,
  discuss: false,
  ...fields,
})

const results: SurveyResults = {
  attended: 12,
  respondents: [
    { profileId: ana, name: "Ana", submittedAt: new Date("2026-12-11T13:00:00Z") },
    { profileId: bia, name: "Bia", submittedAt: new Date("2026-12-12T13:00:00Z") },
  ],
  questions: [
    { key: "nota", text: "Que nota você dá para a festa?", answerType: "rating" },
    { key: "como", text: "Como você soube da festa?", answerType: "multiple" },
    { key: "sugestao", text: "Alguma sugestão?", answerType: "text" },
  ],
  answers: [
    anAnswer(ana, "nota", { rating: 5, comment: "Linda do começo ao fim." }),
    anAnswer(bia, "nota", { rating: 2, comment: "Fiquei deslocade." }),
    anAnswer(ana, "como", { choiceLabels: ["Amigos", "Instagram"] }),
    anAnswer(ana, "sugestao", { text: "Mais água no bar." }),
    anAnswer(bia, "sugestao", { text: "Alguém da equipe circulando.", discuss: true }),
  ],
}

const discussAction = vi.fn()

const renderSection = (
  props: Partial<Parameters<typeof SurveyResultsSection>[0]> = {},
) => {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <SurveyResultsSection
          eventId={eventId}
          surveyUrl={`https://positiv.test/pesquisa/${eventId}`}
          surveyEnabled
          results={results}
          {...props}
        />
      ),
    },
    {
      path: "/api/admin/survey-discuss/:id",
      action: async ({ request, params }) => {
        const fields = Object.fromEntries(await request.formData())
        return discussAction({ id: params.id, ...fields })
      },
    },
  ])
  return render(
    <TooltipProvider>
      <Stub initialEntries={["/"]} />
    </TooltipProvider>,
  )
}

const view = (name: string) => screen.getByRole("tab", { name })

describe("SurveyResultsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    discussAction.mockReturnValue({ ok: true })
  })

  it("copies the survey link for the event's group", async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined)
    renderSection()

    await user.click(
      await screen.findByRole("button", { name: "Copiar link da pesquisa" }),
    )

    expect(writeText).toHaveBeenCalledWith(
      `https://positiv.test/pesquisa/${eventId}`,
    )
    expect(toast.success).toHaveBeenCalledWith("Link da pesquisa copiado")
  })

  it("has no link to copy with the survey switched off, and says why", async () => {
    renderSection({ surveyEnabled: false })

    expect(
      await screen.findByText(/A pesquisa está desligada nas configurações/),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Copiar link da pesquisa" }),
    ).not.toBeInTheDocument()
  })

  it("says how many attended, answered and are marked to discuss", async () => {
    renderSection()

    expect(await screen.findByText("12 compareceram")).toBeInTheDocument()
    expect(screen.getByText("2 responderam")).toBeInTheDocument()
    expect(screen.getByText("1 para discutir")).toBeInTheDocument()
  })

  it("says nobody answered yet, with no views to pick", async () => {
    renderSection({
      results: { attended: 1, respondents: [], questions: [], answers: [] },
    })

    expect(await screen.findByText("Ninguém respondeu ainda.")).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "Por pergunta" })).toBeNull()
  })

  describe("by question", () => {
    it("opens first, every question on one page", async () => {
      renderSection()

      expect(await screen.findByRole("tab", { name: "Por pergunta" })).toHaveAttribute(
        "aria-selected",
        "true",
      )
      for (const text of [
        "Que nota você dá para a festa?",
        "Como você soube da festa?",
        "Alguma sugestão?",
      ]) {
        expect(screen.getByRole("heading", { name: text })).toBeInTheDocument()
      }
    })

    it("gives a score's average and who gave each score", async () => {
      renderSection()

      const score = (await screen.findByRole("heading", {
        name: "Que nota você dá para a festa?",
      })).closest("section") as HTMLElement

      expect(within(score).getByText("3,5")).toBeInTheDocument()
      expect(
        within(within(score).getByRole("list", { name: "Quem marcou 2" }))
          .getByRole("button", { name: "Bia" }),
      ).toBeInTheDocument()
      expect(
        within(score).getByRole("list", { name: "Quem marcou 5 (Excelente)" }),
      ).toHaveTextContent("Ana")
    })

    it("shows every written answer in full, with whose it is", async () => {
      renderSection()

      const written = (await screen.findByRole("heading", {
        name: "Alguma sugestão?",
      })).closest("section") as HTMLElement

      expect(within(written).getByText("Mais água no bar.")).toBeInTheDocument()
      expect(
        within(written).getByText("Alguém da equipe circulando."),
      ).toBeInTheDocument()
      expect(within(written).getByRole("button", { name: "Ana" })).toBeInTheDocument()
    })

    it("keeps only what is marked to discuss when asked", async () => {
      const user = userEvent.setup()
      renderSection()

      await user.click(
        await screen.findByRole("button", { name: "Só o que está para discutir" }),
      )

      expect(screen.queryByText("Mais água no bar.")).toBeNull()
      expect(screen.getByText("Alguém da equipe circulando.")).toBeInTheDocument()
    })
  })

  describe("by person", () => {
    it("opens on a person's name, with all they answered", async () => {
      const user = userEvent.setup()
      renderSection()

      const written = (await screen.findByRole("heading", {
        name: "Alguma sugestão?",
      })).closest("section") as HTMLElement
      await user.click(within(written).getByRole("button", { name: "Bia" }))

      expect(view("Por pessoa")).toHaveAttribute("aria-selected", "true")
      expect(screen.getByRole("heading", { name: "Bia" })).toBeInTheDocument()
      expect(screen.getByText("Fiquei deslocade.")).toBeInTheDocument()
      expect(screen.getByText("Alguém da equipe circulando.")).toBeInTheDocument()
      expect(screen.getByText("Não respondeu")).toBeInTheDocument()
    })

    it("shows a score as its number and a comment without a label", async () => {
      const user = userEvent.setup()
      renderSection()

      await user.click(await screen.findByRole("tab", { name: "Por pessoa" }))
      const score = (screen.getByText("Que nota você dá para a festa?").closest("li") as HTMLElement)

      expect(within(score).getByText("5")).toBeInTheDocument()
      expect(within(score).queryByText(/Excelente/)).not.toBeInTheDocument()
      expect(within(score).getByText("Linda do começo ao fim.")).toBeInTheDocument()
      expect(within(score).queryByText("Comentário")).not.toBeInTheDocument()
    })

    it("steps from one person to the next, and picks one by name", async () => {
      const user = userEvent.setup()
      renderSection()

      await user.click(await screen.findByRole("tab", { name: "Por pessoa" }))
      expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument()

      await user.click(screen.getByRole("button", { name: "Próxima" }))
      expect(screen.getByRole("heading", { name: "Bia" })).toBeInTheDocument()

      await user.selectOptions(screen.getByLabelText("Pessoa"), "Ana")
      expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument()
    })
  })

  describe("discussing an answer", () => {
    it("marks the answer for the event and shows it marked at once", async () => {
      const user = userEvent.setup()
      let save: (value: { ok: boolean }) => void = () => {}
      discussAction.mockReturnValue(
        new Promise((resolve) => {
          save = resolve
        }),
      )
      renderSection()

      const written = (await screen.findByRole("heading", {
        name: "Alguma sugestão?",
      })).closest("section") as HTMLElement
      const [first] = within(written).getAllByRole("button", { name: "Discutir" })
      await user.click(first as HTMLElement)

      await waitFor(() =>
        expect(discussAction).toHaveBeenCalledWith({
          id: eventId,
          profileId: ana,
          answerId: "11111111-sugestao",
          discuss: "true",
        }),
      )
      expect(first).toHaveAttribute("aria-pressed", "true")
      expect(first).toHaveAccessibleName("Para discutir")
      save({ ok: true })
    })

    it("says so when the mark was not saved", async () => {
      const user = userEvent.setup()
      discussAction.mockReturnValue({ ok: false })
      renderSection()

      const written = (await screen.findByRole("heading", {
        name: "Alguma sugestão?",
      })).closest("section") as HTMLElement
      const [first] = within(written).getAllByRole("button", { name: "Discutir" })
      await user.click(first as HTMLElement)

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Não foi possível salvar a marcação. Tente de novo.",
        ),
      )
    })
  })

  describe("as a table", () => {
    it("has a row per person and a column per question", async () => {
      const user = userEvent.setup()
      renderSection()

      await user.click(await screen.findByRole("tab", { name: "Tabela" }))

      const table = await screen.findByTestId("ag-data-table-survey-results")
      await waitFor(() =>
        expect(within(table).getByRole("button", { name: "Bia" })).toBeInTheDocument(),
      )
      expect(
        within(table).getByText("Que nota você dá para a festa?"),
      ).toBeInTheDocument()
      // Kept above the people, so it stays in view while scrolling them.
      const top = table.querySelector<HTMLElement>(".ag-floating-top")
      expect(top).not.toBeNull()
      expect(within(top as HTMLElement).getByText("Média")).toBeInTheDocument()
      expect(within(table).getByText("3,5")).toBeInTheDocument()
    })
  })
})
