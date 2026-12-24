import { render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/survey/survey-submissions.server", () => ({
  getOwnSurveyAnswers: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { getUserContext } from "~/business/auth/auth.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import {
  getOwnSurveyAnswers,
  type OwnSurveyAnswers,
} from "~/business/survey/survey-submissions.server"
import { surveyCopy } from "~/copy/survey"
import { surveySystemCopy } from "~/copy/system/survey"
import SurveyAnswersPage, { loader } from "./survey-answers-page"

type PageProps = Parameters<typeof SurveyAnswersPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const EVENT_ID = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

const systemCopy = { copy: fallbackSystemCopy(surveySystemCopyPage), live: null }

const answers: OwnSurveyAnswers["answers"] = [
  {
    questionText: "Que nota você dá para a festa?",
    answerType: "rating",
    rating: 4,
    choiceLabels: null,
    text: null,
    comment: "Faltou água",
  },
  {
    questionText: "Me senti em um espaço seguro.",
    answerType: "likert",
    rating: 5,
    choiceLabels: null,
    text: null,
    comment: null,
  },
  {
    questionText: "O que você mais curtiu?",
    answerType: "multiple",
    rating: null,
    choiceLabels: ["Música", "Pessoas"],
    text: null,
    comment: null,
  },
  {
    questionText: "Algo mais?",
    answerType: "text",
    rating: null,
    choiceLabels: null,
    text: "Voltaria amanhã.",
    comment: null,
  },
]

const own: OwnSurveyAnswers = {
  eventTitle: "Festa de Verão",
  submittedAt: new Date("2026-12-11T15:00:00.000Z"),
  answers,
}

const runLoader = (festa = EVENT_ID) =>
  loader({
    request: new Request(`http://localhost/pesquisa/${festa}/respostas`),
    params: { festa },
  } as unknown as LoaderArgs)

const renderPage = (loaderData: Partial<PageProps["loaderData"]> = {}) =>
  render(
    <MemoryRouter initialEntries={[`/pesquisa/${EVENT_ID}/respostas`]}>
      <SurveyAnswersPage
        {...({
          loaderData: {
            eventTitle: "Festa de Verão",
            submittedAt: "2026-12-11T15:00:00.000Z",
            answers,
            systemCopy,
            ...loaderData,
          },
        } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("survey answers page loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getUserContext).mockResolvedValue({
      currentProfile: { id: "profile-1" },
    } as never)
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy as never)
    vi.mocked(getOwnSurveyAnswers).mockResolvedValue(own)
  })

  it("hands the page the person's own answers to the event", async () => {
    expect(await runLoader()).toEqual({
      eventTitle: "Festa de Verão",
      submittedAt: "2026-12-11T15:00:00.000Z",
      answers,
      systemCopy,
    })
    expect(getOwnSurveyAnswers).toHaveBeenCalledWith(EVENT_ID, {
      id: "profile-1",
    })
  })

  it("sends whoever has no answers to the event back to Minhas festas", async () => {
    vi.mocked(getOwnSurveyAnswers).mockResolvedValue(null)

    const result = await runLoader()

    expect((result as Response).headers.get("Location")).toBe(
      "/dashboard/minhas-festas",
    )
  })

  it("sends someone without a profile back to Minhas festas, without a query", async () => {
    vi.mocked(getUserContext).mockResolvedValue({ currentProfile: null } as never)

    const result = await runLoader()

    expect((result as Response).headers.get("Location")).toBe(
      "/dashboard/minhas-festas",
    )
    expect(getOwnSurveyAnswers).not.toHaveBeenCalled()
  })

  it("answers 404 for an address that is no event id, without a query", async () => {
    await expect(runLoader("festa-de-verao")).rejects.toMatchObject({
      status: 404,
    })
    expect(getOwnSurveyAnswers).not.toHaveBeenCalled()
  })
})

describe("survey answers page", () => {
  it("heads the answers with their title, the party and when they were sent", () => {
    renderPage()

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: surveySystemCopy.answersTitle,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("Festa de Verão")).toBeInTheDocument()
    expect(screen.getByText(/Enviada em 11 de dezembro de 2026/)).toBeInTheDocument()
    expect(screen.getByText(surveySystemCopy.answersIntro)).toBeInTheDocument()
  })

  it("shows each question as the person saw it, in order, with the answer and the comment", () => {
    renderPage()

    const cards = within(screen.getByRole("list", { name: surveySystemCopy.answersTitle }))
      .getAllByRole("listitem")
      .filter((item) => item.parentElement?.tagName === "OL")

    expect(cards).toHaveLength(4)
    expect(cards[0]).toHaveTextContent("Que nota você dá para a festa?")
    expect(cards[0]).toHaveTextContent(surveyCopy.answers.rating(4))
    expect(cards[0]).toHaveTextContent("Faltou água")
    expect(cards[1]).toHaveTextContent("Me senti em um espaço seguro.")
    expect(cards[1]).toHaveTextContent("Concordo totalmente")
    expect(cards[2]).toHaveTextContent("Música")
    expect(cards[2]).toHaveTextContent("Pessoas")
    expect(cards[3]).toHaveTextContent("Voltaria amanhã.")
  })

  it("says so when the survey was sent without any answer", () => {
    renderPage({ answers: [] })

    expect(screen.getByText(surveySystemCopy.answersEmpty)).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })

  it("leads back to Minhas festas", () => {
    renderPage()

    expect(
      screen.getByRole("link", { name: surveyCopy.answers.back }),
    ).toHaveAttribute("href", "/dashboard/minhas-festas")
  })
})
