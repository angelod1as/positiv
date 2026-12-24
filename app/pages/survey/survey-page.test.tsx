import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/survey/survey-access.server", () => ({
  findSurveyAccess: vi.fn(),
}))

vi.mock("~/business/survey/survey-submissions.server", () => ({
  hasAnsweredSurvey: vi.fn(),
}))

vi.mock("~/business/cms/post-event-survey-cache.server", () => ({
  postEventSurveyCache: { get: vi.fn() },
}))

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { error: vi.fn() },
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { getUserContext } from "~/business/auth/auth.server"
import { postEventSurveyCache } from "~/business/cms/post-event-survey-cache.server"
import type {
  PostEventSurvey,
  SurveyQuestion,
} from "~/business/cms/post-event-survey.schema"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { surveySystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { findSurveyAccess } from "~/business/survey/survey-access.server"
import { hasAnsweredSurvey } from "~/business/survey/survey-submissions.server"
import { surveyCopy } from "~/copy/survey"
import { surveySystemCopy } from "~/copy/system/survey"
import SurveyPage, { loader } from "./survey-page"

type PageProps = Parameters<typeof SurveyPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const EVENT_ID = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

const questions: SurveyQuestion[] = [
  {
    key: "geral",
    text: "Como foi a festa?",
    required: true,
    answerType: "rating",
    hasComment: false,
    commentRequired: false,
  },
  {
    key: "voltaria",
    text: "Você voltaria?",
    required: true,
    answerType: "single",
    hasComment: false,
    commentRequired: false,
    options: [
      { key: "sim", label: "Sim" },
      { key: "nao", label: "Não" },
    ],
  },
]

const blocks = (text: string, marks: string[] = []) => [
  {
    _type: "block" as const,
    _key: text,
    style: "normal" as const,
    markDefs: [],
    children: [{ _type: "span" as const, _key: "s", text, marks }],
  },
]

const surveyOf = (
  items: PostEventSurvey["items"] = questions.map((question) => ({
    kind: "question" as const,
    question,
  })),
  opening: PostEventSurvey["opening"] = null,
): PostEventSurvey => ({
  opening,
  items,
  questions: items.flatMap((item) =>
    item.kind === "question" ? [item.question] : [],
  ),
})

const survey = surveyOf()

const systemCopy = { copy: fallbackSystemCopy(surveySystemCopyPage), live: null }

const runLoader = (festa = EVENT_ID) =>
  loader({
    request: new Request(`http://localhost/pesquisa/${festa}`),
    params: { festa },
  } as unknown as LoaderArgs)

const renderPage = (loaderData: Partial<PageProps["loaderData"]> = {}) =>
  render(
    <MemoryRouter initialEntries={[`/pesquisa/${EVENT_ID}`]}>
      <SurveyPage
        {...({
          loaderData: {
            state: "answer",
            eventId: EVENT_ID,
            eventTitle: "Festa de Verão",
            profileId: "profile-1",
            survey,
            systemCopy,
            ...loaderData,
          },
        } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("survey page loader", () => {
  beforeEach(() => {
    vi.mocked(getUserContext).mockResolvedValue({
      currentProfile: { id: "profile-1" },
    } as never)
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy as never)
    vi.mocked(findSurveyAccess).mockResolvedValue({
      access: "allowed",
      eventTitle: "Festa de Verão",
    })
    vi.mocked(hasAnsweredSurvey).mockResolvedValue(false)
    vi.mocked(postEventSurveyCache.get).mockResolvedValue(survey)
  })

  afterEach(() => vi.clearAllMocks())

  it("gives someone who may answer the event and the current survey", async () => {
    const data = await runLoader()

    expect(data).toMatchObject({
      state: "answer",
      eventId: EVENT_ID,
      eventTitle: "Festa de Verão",
      profileId: "profile-1",
      survey,
    })
    expect(findSurveyAccess).toHaveBeenCalledWith(EVENT_ID, "profile-1")
  })

  it.each(["not-open", "closed", "not-attended"] as const)(
    "says %s without loading the questions",
    async (access) => {
      vi.mocked(findSurveyAccess).mockResolvedValue({
        access,
        eventTitle: "Festa de Verão",
      })

      const data = await runLoader()

      expect(data).toMatchObject({ state: access, survey: null })
      expect(postEventSurveyCache.get).not.toHaveBeenCalled()
    },
  )

  it("says the survey is answered when the person already sent it", async () => {
    vi.mocked(hasAnsweredSurvey).mockResolvedValue(true)
    vi.mocked(findSurveyAccess).mockResolvedValue({
      access: "closed",
      eventTitle: "Festa de Verão",
    })

    expect(await runLoader()).toMatchObject({ state: "answered" })
  })

  it("says the event is not found for an event nobody has", async () => {
    vi.mocked(findSurveyAccess).mockResolvedValue({
      access: "not-found",
      eventTitle: null,
    })
    vi.mocked(hasAnsweredSurvey).mockResolvedValue(true)

    // Both lookups run together; an answer can't make a missing event exist.
    expect(await runLoader()).toMatchObject({ state: "not-found" })
  })

  it("answers 404 for an address that is no event id, without a query", async () => {
    await expect(runLoader("festa-de-verao")).rejects.toMatchObject({
      status: 404,
    })
    expect(findSurveyAccess).not.toHaveBeenCalled()
  })

  it("says the survey is unavailable when Sanity fails or has no questions", async () => {
    vi.mocked(postEventSurveyCache.get).mockRejectedValue(new Error("down"))
    expect(await runLoader()).toMatchObject({ state: "unavailable" })

    vi.mocked(postEventSurveyCache.get).mockResolvedValue(null)
    expect(await runLoader()).toMatchObject({ state: "unavailable" })
  })

  it("lets nobody without a profile answer", async () => {
    vi.mocked(getUserContext).mockResolvedValue({ currentProfile: null } as never)

    expect(await runLoader()).toMatchObject({ state: "not-attended" })
    expect(findSurveyAccess).not.toHaveBeenCalled()
  })
})

describe("survey page", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal("fetch", vi.fn())
  })

  afterEach(() => vi.unstubAllGlobals())

  it("heads the survey with the party and the group notice", () => {
    renderPage()

    expect(
      screen.getByRole("heading", { level: 1, name: "Festa de Verão" }),
    ).toBeInTheDocument()
    expect(screen.getByText(surveySystemCopy.groupNotice)).toBeInTheDocument()
    expect(screen.getByText("Como foi a festa?")).toBeInTheDocument()
    expect(screen.queryByText("Você voltaria?")).not.toBeInTheDocument()
  })

  it.each([
    ["not-open", surveySystemCopy.notOpen],
    ["closed", surveySystemCopy.closed],
    ["not-attended", surveySystemCopy.notAttended],
    ["answered", surveySystemCopy.answered],
    ["unavailable", surveySystemCopy.unavailable],
  ] as const)("shows %s in place of the questions", (state, message) => {
    renderPage({ state, survey: null })

    expect(screen.getByRole("note")).toHaveTextContent(message)
    expect(screen.getByText(surveySystemCopy.groupNotice)).toBeInTheDocument()
    expect(screen.queryByText("Como foi a festa?")).not.toBeInTheDocument()
  })

  it("leads an answered survey to the person's answers", () => {
    renderPage({ state: "answered", survey: null })

    expect(
      screen.getByRole("link", { name: surveyCopy.answers.view }),
    ).toHaveAttribute("href", `/pesquisa/${EVENT_ID}/respostas`)
  })

  it.each(["not-open", "closed", "not-attended", "unavailable"] as const)(
    "offers no answers to see when %s",
    (state) => {
      renderPage({ state, survey: null })

      expect(
        screen.queryByRole("link", { name: surveyCopy.answers.view }),
      ).not.toBeInTheDocument()
    },
  )

  it("shows only the not-found notice for a link that leads nowhere", () => {
    renderPage({ state: "not-found", eventTitle: null, survey: null })

    expect(screen.getByRole("note")).toHaveTextContent(
      surveySystemCopy.notFound,
    )
    expect(
      screen.queryByText(surveySystemCopy.groupNotice),
    ).not.toBeInTheDocument()
  })

  it("asks one question at a time and sends the answers on the last one", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true }))
    renderPage()

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))

    expect(await screen.findByText("Você voltaria?")).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Sim" }))
    await user.click(screen.getByRole("button", { name: surveyCopy.send }))

    expect(await screen.findByText(surveySystemCopy.sent)).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: surveyCopy.answers.view }),
    ).toHaveAttribute("href", `/pesquisa/${EVENT_ID}/respostas`)
    expect(fetch).toHaveBeenCalledWith(
      `/api/pesquisa/${EVENT_ID}`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify([
          { questionKey: "geral", rating: 5 },
          { questionKey: "voltaria", choiceKeys: ["sim"] },
        ]),
      }),
    )
  })

  it("picks up where the person left off after leaving", async () => {
    const user = userEvent.setup()
    const { unmount } = renderPage()

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))
    await screen.findByText("Você voltaria?")
    unmount()

    renderPage()

    await waitFor(() =>
      expect(screen.getByText("Você voltaria?")).toBeInTheDocument(),
    )
  })

  it("opens on the survey's opening, then asks the first question", async () => {
    const user = userEvent.setup()
    renderPage({
      survey: surveyOf(undefined, {
        title: "Feedback da festa",
        body: blocks("Pode soltar o verbo.", ["strong"]),
      }),
    })

    expect(
      screen.getByRole("heading", { level: 2, name: "Feedback da festa" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Pode soltar o verbo.").tagName).toBe("STRONG")
    expect(screen.queryByText("Como foi a festa?")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: surveyCopy.start }))

    expect(await screen.findByText("Como foi a festa?")).toBeInTheDocument()
  })

  it("shows a text block on a screen of its own and sends only the answers", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true }))
    renderPage({
      survey: surveyOf([
        { kind: "question", question: questions[0] },
        {
          kind: "text",
          id: "local",
          title: "Sobre a infraestrutura do local",
          body: blocks("O motel tem paredes finas."),
        },
        { kind: "question", question: questions[1] },
      ]),
    })

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Sobre a infraestrutura do local",
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("O motel tem paredes finas.")).toBeInTheDocument()
    expect(screen.queryByText("Você voltaria?")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Continuar" }))

    await user.click(await screen.findByRole("radio", { name: "Sim" }))
    await user.click(screen.getByRole("button", { name: surveyCopy.send }))

    expect(await screen.findByText(surveySystemCopy.sent)).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      `/api/pesquisa/${EVENT_ID}`,
      expect.objectContaining({
        body: JSON.stringify([
          { questionKey: "geral", rating: 5 },
          { questionKey: "voltaria", choiceKeys: ["sim"] },
        ]),
      }),
    )
  })

  it("keeps the draft when only a question's supporting text changed", async () => {
    const user = userEvent.setup()
    const { unmount } = renderPage()

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))
    await screen.findByText("Você voltaria?")
    unmount()

    // Read, never answered: a fixed typo in it changes no answer.
    renderPage({
      survey: surveyOf([
        {
          kind: "question",
          question: { ...questions[0], description: blocks("Pense na festa.") },
        },
        { kind: "question", question: questions[1] },
      ]),
    })

    await waitFor(() =>
      expect(screen.getByText("Você voltaria?")).toBeInTheDocument(),
    )
  })

  it("starts over when the screen the person left on is gone", async () => {
    const user = userEvent.setup()
    const withBlock = surveyOf([
      { kind: "question", question: questions[0] },
      { kind: "text", id: "local", title: "Sobre o local", body: undefined },
      { kind: "question", question: questions[1] },
    ])
    const { unmount } = renderPage({ survey: withBlock })

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))
    await screen.findByRole("heading", { level: 2, name: "Sobre o local" })
    unmount()

    // The Editor took the block out: the questions, and so the draft's
    // scope, are the same, but the step it was on is not.
    renderPage({ survey: surveyOf() })

    await waitFor(() =>
      expect(screen.getByText("Como foi a festa?")).toBeInTheDocument(),
    )
    expect(screen.queryByText("Sobre o local")).not.toBeInTheDocument()
  })

  it("sends from a text block that closes the survey", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true }))
    renderPage({
      survey: surveyOf([
        { kind: "question", question: questions[0] },
        {
          kind: "text",
          id: "fim",
          title: "Valeu!",
          body: blocks("Até a próxima."),
        },
      ]),
    })

    await user.click(screen.getByRole("radio", { name: /Excelente|5/ }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))
    await screen.findByRole("heading", { level: 2, name: "Valeu!" })
    await user.click(screen.getByRole("button", { name: surveyCopy.send }))

    expect(await screen.findByText(surveySystemCopy.sent)).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      `/api/pesquisa/${EVENT_ID}`,
      expect.objectContaining({
        body: JSON.stringify([{ questionKey: "geral", rating: 5 }]),
      }),
    )
  })

  it("shows a question's supporting text under it", () => {
    renderPage({
      survey: surveyOf([
        {
          kind: "question",
          question: {
            ...questions[0],
            description: blocks("Pense na festa toda.", ["strong"]),
          },
        },
      ]),
    })

    expect(screen.getByText("Como foi a festa?")).toBeInTheDocument()
    expect(screen.getByText("Pense na festa toda.").tagName).toBe("STRONG")
  })

  it("goes from the opening straight into a text block", async () => {
    const user = userEvent.setup()
    renderPage({
      survey: surveyOf(
        [
          {
            kind: "text",
            id: "aviso",
            title: "ATENÇÃO, LEIA ISSO",
            body: blocks("Suas respostas são confidenciais."),
          },
          { kind: "question", question: questions[0] },
        ],
        { title: "Feedback da festa", body: blocks("Pode soltar o verbo.") },
      ),
    })

    await user.click(screen.getByRole("button", { name: surveyCopy.start }))
    expect(
      await screen.findByRole("heading", { level: 2, name: "ATENÇÃO, LEIA ISSO" }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Continuar" }))
    expect(await screen.findByText("Como foi a festa?")).toBeInTheDocument()
  })
})
