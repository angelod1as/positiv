import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

const getContext = vi.fn()
vi.mock("~/business/auth/auth.server", () => ({
  getContext: (...args: unknown[]) => getContext(...args),
}))

const isSurveyEnabled = vi.fn()
vi.mock("~/business/settings/app-settings.server", () => ({
  isSurveyEnabled: () => isSurveyEnabled(),
}))

const findSurveyEvent = vi.fn()
vi.mock("~/business/survey/survey-access.server", () => ({
  findSurveyEvent: (...args: unknown[]) => findSurveyEvent(...args),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { PERMISSIONS } from "~/business/auth/permissions"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import type { SurveyAccess } from "~/business/survey/survey-access"
import { studioCopy } from "~/test/studio-copy"
import SurveyPage, { loader } from "./survey-page"

const systemCopy = { copy: studioCopy(dashboardSystemCopyPage), live: null }

const EVENT_ID = "6f1c3c5e-6a43-4b57-9a0e-3f4b1b0f2a11"
const DAY = 24 * 60 * 60 * 1000

type LoaderArgs = Parameters<typeof loader>[0]

const call = (eventId: string = EVENT_ID) =>
  loader({
    request: new Request(`http://localhost:5173/pesquisa/${eventId}`),
    params: { eventId },
  } as unknown as LoaderArgs)

const endedYesterday = () => ({
  event: {
    title: "Festa de Dezembro",
    time_event_start: new Date(Date.now() - 2 * DAY).toISOString(),
    time_event_end: new Date(Date.now() - DAY).toISOString(),
  },
  attendance: "attended",
})

describe("the survey link", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getContext.mockResolvedValue({
      currentProfile: { id: "p1", permissions: [] },
    })
    isSurveyEnabled.mockResolvedValue(true)
    findSurveyEvent.mockResolvedValue(endedYesterday())
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
  })

  it("sends a signed-out visitor to the login, naming the survey", async () => {
    getContext.mockResolvedValue({ currentProfile: null })

    const result = await call()

    expect(result).toBeInstanceOf(Response)
    expect((result as Response).headers.get("Location")).toBe(
      `/entrar?redirect_to=%2Fpesquisa%2F${EVENT_ID}`,
    )
    expect(findSurveyEvent).not.toHaveBeenCalled()
  })

  it("lets in someone who attended, naming the event", async () => {
    const result = await call()

    expect(findSurveyEvent).toHaveBeenCalledWith(EVENT_ID, "p1")
    expect(result).toMatchObject({
      access: "allowed",
      eventTitle: "Festa de Dezembro",
      systemCopy,
    })
  })

  it("turns away someone who did not attend, without naming the event", async () => {
    findSurveyEvent.mockResolvedValue({ ...endedYesterday(), attendance: null })

    const result = await call()

    expect(result).toMatchObject({ access: "not-attended", eventTitle: null })
  })

  it("closes five days after the event ends", async () => {
    findSurveyEvent.mockResolvedValue({
      event: {
        title: "Festa antiga",
        time_event_start: new Date(Date.now() - 7 * DAY).toISOString(),
        time_event_end: new Date(Date.now() - 6 * DAY).toISOString(),
      },
      attendance: "attended",
    })

    const result = await call()

    expect(result).toMatchObject({ access: "closed", eventTitle: null })
  })

  it("keeps participants out while the survey is switched off", async () => {
    isSurveyEnabled.mockResolvedValue(false)

    const result = await call()

    expect(result).toMatchObject({ access: "not-open", eventTitle: null })
  })

  it("lets an admin in as a test while the survey is switched off", async () => {
    isSurveyEnabled.mockResolvedValue(false)
    getContext.mockResolvedValue({
      currentProfile: { id: "admin", permissions: [PERMISSIONS.ADMIN_PANEL] },
    })
    findSurveyEvent.mockResolvedValue({ ...endedYesterday(), attendance: null })

    const result = await call()

    expect(result).toMatchObject({
      access: "test",
      eventTitle: "Festa de Dezembro",
    })
  })

  it("answers 404 to an address that is not an event id, without asking the database", async () => {
    await expect(call("not-an-id")).rejects.toMatchObject({ status: 404 })
    expect(findSurveyEvent).not.toHaveBeenCalled()
  })

  it("reports an event nobody has", async () => {
    findSurveyEvent.mockResolvedValue({ event: null, attendance: null })

    const result = await call()

    expect(result).toMatchObject({ access: "not-found", eventTitle: null })
  })
})

describe("the survey page", () => {
  const draw = (access: SurveyAccess, eventTitle: string | null = null) =>
    render(
      <MemoryRouter>
        <SurveyPage
          {...({
            loaderData: { access, eventTitle, systemCopy },
          } as Parameters<typeof SurveyPage>[0])}
        />
      </MemoryRouter>,
    )

  it("shows the event to someone who may answer", () => {
    draw("allowed", "Festa de Dezembro")

    expect(
      screen.getByRole("heading", { name: "Pesquisa pós-festa" }),
    ).toBeVisible()
    expect(screen.getByText("Festa de Dezembro")).toBeVisible()
    expect(screen.getByText("Studio: surveySoon")).toBeVisible()
    expect(screen.queryByText("Studio: surveyTest")).not.toBeInTheDocument()
  })

  it("tells an admin the survey is a test", () => {
    draw("test", "Festa de Dezembro")

    expect(screen.getByText("Studio: surveyTest")).toBeVisible()
  })

  it.each([
    ["not-found", "surveyNotFoundTitle", "surveyNotFound"],
    ["not-open", "surveyNotOpenTitle", "surveyNotOpen"],
    ["closed", "surveyClosedTitle", "surveyClosed"],
    ["not-attended", "surveyNotAttendedTitle", "surveyNotAttended"],
  ] as const)(
    "explains %s with the texts published in the Studio",
    (access, title, body) => {
      draw(access)

      expect(
        screen.getByRole("heading", { name: `Studio: ${title}` }),
      ).toBeVisible()
      expect(screen.getByText(`Studio: ${body}`)).toBeVisible()
      expect(
        screen.getByRole("link", { name: "Voltar para o painel" }),
      ).toBeVisible()
    },
  )
})
