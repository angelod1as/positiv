import type { ActionFunctionArgs } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { action } from "./survey-discuss"

const setSurveyAnswerDiscuss = vi.hoisted(() => vi.fn())
const getAdminContext = vi.hoisted(() => vi.fn())

vi.mock("~/business/survey/survey-results.server", () => ({
  setSurveyAnswerDiscuss,
}))
vi.mock("~/business/auth/admin-context.server", () => ({ getAdminContext }))

const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const profileId = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"
const answerId = "aaaaaaaa-1111-4111-8111-111111111111"
const currentProfile = { id: "profile-1", permissions: ["admin.panel"] }

const post = (fields: Record<string, string>, id = eventId) =>
  action({
    request: new Request(`http://localhost/api/admin/survey-discuss/${id}`, {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
    params: { id },
    context: {},
  } as unknown as ActionFunctionArgs)

describe("survey discuss endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getAdminContext.mockResolvedValue({ currentProfile })
  })

  it.each([
    ["true", true],
    ["false", false],
  ])("marks the answer to discuss: %s", async (value, discuss) => {
    setSurveyAnswerDiscuss.mockResolvedValue(true)

    const result = await post({ profileId, answerId, discuss: value })

    expect(getAdminContext).toHaveBeenCalled()
    expect(setSurveyAnswerDiscuss).toHaveBeenCalledWith(
      { eventId, profileId, answerId, discuss },
      currentProfile,
    )
    expect(result).toEqual({ ok: true })
  })

  it("says so when nothing was marked", async () => {
    setSurveyAnswerDiscuss.mockResolvedValue(false)

    expect(await post({ profileId, answerId, discuss: "true" })).toEqual({
      ok: false,
    })
  })

  it("refuses ids that are no ids", async () => {
    expect(
      await post({ profileId, answerId: "nope", discuss: "true" }),
    ).toEqual({ ok: false })
    expect(
      await post({ profileId: "nope", answerId, discuss: "true" }),
    ).toEqual({ ok: false })
    expect(setSurveyAnswerDiscuss).not.toHaveBeenCalled()
  })

  it("answers 404 for an event address that is no id", async () => {
    const thrown = await post({ profileId, answerId, discuss: "true" }, "nope")
      .catch((error: unknown) => error)

    expect((thrown as Response).status).toBe(404)
    expect(setSurveyAnswerDiscuss).not.toHaveBeenCalled()
  })
})
