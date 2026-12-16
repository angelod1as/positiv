import { beforeEach, describe, expect, it, vi } from "vitest"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { getAdminEventById } from "~/business/event/event.server"
import {
  getSurveyResponse,
  setSurveyAnswerDiscuss,
} from "~/business/survey/survey-results.server"
import { action, loader } from "./survey-response-page"

vi.mock("~/business/auth/admin-context.server", () => ({
  getAdminContext: vi.fn(),
}))
vi.mock("~/business/event/event.server", () => ({
  getAdminEventById: vi.fn(),
}))
vi.mock("~/business/survey/survey-results.server", () => ({
  getSurveyResponse: vi.fn(),
  setSurveyAnswerDiscuss: vi.fn(),
}))

type AdminContext = Awaited<ReturnType<typeof getAdminContext>>
type EventResult = Awaited<ReturnType<typeof getAdminEventById>>

const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const profileId = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"
const answerId = "aaaaaaaa-1111-4111-8111-111111111111"
const currentProfile = {
  id: "11111111-2222-4333-8444-555555555555",
  permissions: ["admin.panel"],
}
const url = `http://localhost/admin/eventos/${eventId}/pesquisa/${profileId}`

const response = {
  name: "Ana",
  submittedAt: new Date("2026-12-11T13:00:00.000Z"),
  answers: [],
}

const runLoader = (params = { eventId, profileId }) =>
  loader({
    request: new Request(url),
    params,
  } as Parameters<typeof loader>[0])

const runAction = (fields: Record<string, string>) =>
  action({
    request: new Request(url, {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
    params: { eventId, profileId },
  } as Parameters<typeof action>[0])

describe("survey response page", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile,
    } as unknown as AdminContext)
    vi.mocked(getAdminEventById).mockResolvedValue({
      success: true,
      data: { id: eventId, title: "Festa de dezembro" },
      errors: [],
    } as unknown as EventResult)
    vi.mocked(getSurveyResponse).mockResolvedValue(response)
  })

  describe("loader", () => {
    it("reads the person's answers as the admin, with the event's title", async () => {
      const data = await runLoader()

      expect(getSurveyResponse).toHaveBeenCalledWith(
        eventId,
        profileId,
        currentProfile,
      )
      expect(data).toEqual({
        eventId,
        eventTitle: "Festa de dezembro",
        response,
      })
    })

    it("sends the admin back to the event's survey when there are no answers", async () => {
      vi.mocked(getSurveyResponse).mockResolvedValue(null)

      const thrown = await runLoader().catch((error: unknown) => error)

      expect((thrown as Response).status).toBe(302)
      expect((thrown as Response).headers.get("Location")).toBe(
        `/admin/eventos/${eventId}?aba=pesquisa`,
      )
    })

    it("answers 404 for an address that is no id", async () => {
      const thrown = await runLoader({ eventId, profileId: "nope" }).catch(
        (error: unknown) => error,
      )

      expect((thrown as Response).status).toBe(404)
      expect(getSurveyResponse).not.toHaveBeenCalled()
    })
  })

  describe("action", () => {
    it.each([
      ["true", true],
      ["false", false],
    ])("marks the answer to discuss: %s", async (value, discuss) => {
      vi.mocked(setSurveyAnswerDiscuss).mockResolvedValue(true)

      const result = await runAction({
        intent: "discuss",
        answerId,
        discuss: value,
      })

      expect(getAdminContext).toHaveBeenCalled()
      expect(setSurveyAnswerDiscuss).toHaveBeenCalledWith(
        { eventId, profileId, answerId, discuss },
        currentProfile,
      )
      expect(result).toEqual({ ok: true })
    })

    it("says so when nothing was marked", async () => {
      vi.mocked(setSurveyAnswerDiscuss).mockResolvedValue(false)

      const result = await runAction({
        intent: "discuss",
        answerId,
        discuss: "true",
      })

      expect(result).toEqual({ ok: false })
    })

    it("refuses an answer id that is no id, or an unknown intent", async () => {
      expect(
        await runAction({ intent: "discuss", answerId: "nope", discuss: "true" }),
      ).toEqual({ ok: false })
      expect(
        await runAction({ intent: "other", answerId, discuss: "true" }),
      ).toEqual({ ok: false })
      expect(setSurveyAnswerDiscuss).not.toHaveBeenCalled()
    })
  })
})
