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
import type { SurveyQuestion } from "~/business/cms/post-event-survey.schema"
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
            questions,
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
    vi.mocked(postEventSurveyCache.get).mockResolvedValue({ questions })
  })

  afterEach(() => vi.clearAllMocks())

  it("gives someone who may answer the event and the current questions", async () => {
    const data = await runLoader()

    expect(data).toMatchObject({
      state: "answer",
      eventId: EVENT_ID,
      eventTitle: "Festa de Verão",
      profileId: "profile-1",
      questions,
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

      expect(data).toMatchObject({ state: access, questions: null })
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
    renderPage({ state, questions: null })

    expect(screen.getByRole("note")).toHaveTextContent(message)
    expect(screen.getByText(surveySystemCopy.groupNotice)).toBeInTheDocument()
    expect(screen.queryByText("Como foi a festa?")).not.toBeInTheDocument()
  })

  it("shows only the not-found notice for a link that leads nowhere", () => {
    renderPage({ state: "not-found", eventTitle: null, questions: null })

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
})
