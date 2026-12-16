import type { ActionFunctionArgs } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { surveySystemCopy } from "~/copy/system/survey"
import { action } from "./submit-survey"

const save = vi.hoisted(() => vi.fn())
const getUserContext = vi.hoisted(() => vi.fn())

vi.mock("~/business/survey/survey-submissions.server", () => ({
  saveSurveySubmission: save,
}))

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext,
}))

// Sanity is out of reach in a unit test: the code copy answers.
vi.mock("~/business/cms/system-copy.server", async () => {
  const { fallbackSystemCopy } = await import("~/business/cms/system-copy")
  return {
    loadPublishedSystemCopy: vi.fn(async (page) => fallbackSystemCopy(page)),
  }
})

const EVENT_ID = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"
const currentProfile = { id: "profile-1", permissions: [] }

const post = (body: string, festa = EVENT_ID) =>
  action({
    request: new Request(`http://localhost/api/pesquisa/${festa}`, {
      method: "POST",
      body,
    }),
    params: { festa },
    context: {},
  } as unknown as ActionFunctionArgs)

describe("post-event survey commit endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUserContext.mockResolvedValue({ currentProfile })
  })

  it("saves the answers for the person signed in", async () => {
    save.mockResolvedValue({ ok: true, id: "submission-1" })
    const answers = [{ questionKey: "festa", rating: 5 }]

    const response = await post(JSON.stringify(answers))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(save).toHaveBeenCalledWith(currentProfile, EVENT_ID, answers)
  })

  it.each([
    ["already-answered", surveySystemCopy.answered],
    ["closed", surveySystemCopy.closed],
    ["not-open", surveySystemCopy.notOpen],
    ["not-attended", surveySystemCopy.notAttended],
    ["not-found", surveySystemCopy.notFound],
    ["no-survey", surveySystemCopy.unavailable],
    ["invalid", surveySystemCopy.surveyChanged],
  ])("says why a %s save was refused", async (reason, message) => {
    save.mockResolvedValue({ ok: false, reason })

    const response = await post(JSON.stringify([]))

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ ok: false, errors: [], message })
  })

  it("refuses someone signed in without a profile", async () => {
    getUserContext.mockResolvedValue({ currentProfile: null })

    const response = await post(JSON.stringify([]))

    expect(response.status).toBe(403)
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a body that is not JSON", async () => {
    const response = await post("{")

    expect(response.status).toBe(400)
    expect(save).not.toHaveBeenCalled()
  })

  it("answers 404 for an address that is no event id", async () => {
    await expect(post("[]", "nope")).rejects.toMatchObject({ status: 404 })
    expect(save).not.toHaveBeenCalled()
  })
})
