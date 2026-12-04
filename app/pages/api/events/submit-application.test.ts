import { beforeEach, describe, expect, it, vi } from "vitest"
import { action } from "./submit-application"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn().mockResolvedValue({ currentProfile: { id: "me" } }),
}))

vi.mock("~/business/application/rules-session.server", async (importOriginal) => ({
  // The gate check itself stays real: a mock of it could not catch the two
  // guards drifting apart, which is the whole reason it is shared.
  ...(await importOriginal<typeof import("~/business/application/rules-session.server")>()),
  rulesSessionStorage: {
    getSession: vi.fn(),
  },
}))

vi.mock("~/business/application/apply-to-event.server", () => ({
  applyToEvent: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadPublishedSystemCopy: vi.fn(),
}))

vi.mock("~/business/profile/likert-answers.server", () => ({
  mustAnswerLikertBeforeApplying: vi.fn(),
}))

import { applyToEvent } from "~/business/application/apply-to-event.server"
import { mustAnswerLikertBeforeApplying } from "~/business/profile/likert-answers.server"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import { studioCopy } from "~/test/studio-copy"

beforeEach(() => {
  vi.mocked(loadPublishedSystemCopy).mockResolvedValue(
    studioCopy(dashboardSystemCopyPage),
  )
})
import { rulesSessionStorage } from "~/business/application/rules-session.server"

const mockApplyToEvent = vi.mocked(applyToEvent)
const mockGetSession = vi.mocked(rulesSessionStorage.getSession)
const mockMustAnswerLikert = vi.mocked(mustAnswerLikertBeforeApplying)

const filledIn = {
  referred: "ninguém",
  bond: "Posso ir sozinhe.",
  notes: "",
  referrals: "",
  companions: "",
}

const passedQuizFor = (events?: string[]) => {
  mockGetSession.mockResolvedValue({
    get: vi.fn().mockReturnValue(events),
  } as never)
}

const submit = async (answers: unknown = filledIn) => {
  const request = new Request(
    "http://localhost/api/events/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c/application",
    {
      method: "POST",
      body: typeof answers === "string" ? answers : JSON.stringify(answers),
      headers: { "Content-Type": "application/json" },
    },
  )

  const response = (await action({
    request,
    url: new URL(request.url),
    pattern: "/api/events/:id/application",
    params: { id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" },
    context: {} as never,
  })) as Response

  return {
    response,
    body: (await response.json()) as {
      ok: boolean
      emailSent?: boolean
      message?: string
      errors?: { questionId: string; message: string }[]
    },
  }
}

describe("the event application submit", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    passedQuizFor(["3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"])
    mockApplyToEvent.mockResolvedValue({
      success: true,
      data: { emailSent: true },
    } as never)
    mockMustAnswerLikert.mockResolvedValue(false)
  })

  it("turns down someone who still has to answer the Likert scale", async () => {
    mockMustAnswerLikert.mockResolvedValue(true)

    const { response, body } = await submit()

    expect(response.status).toBe(409)
    expect(body).toEqual({
      ok: false,
      errors: [],
      message: "Studio: likertRequired",
    })
    expect(mockMustAnswerLikert).toHaveBeenCalledWith({ id: "me" })
    expect(mockApplyToEvent).not.toHaveBeenCalled()
  })

  it("turns down a browser that passed no quiz", async () => {
    passedQuizFor(undefined)

    const { response, body } = await submit()

    expect(response.status).toBe(403)
    expect(body.ok).toBe(false)
    expect(mockApplyToEvent).not.toHaveBeenCalled()
  })

  it("turns down a browser that passed another event's quiz", async () => {
    passedQuizFor(["456"])

    const { response } = await submit()

    expect(response.status).toBe(403)
    expect(mockApplyToEvent).not.toHaveBeenCalled()
  })

  it("applies to the event in the url, dated by this machine", async () => {
    await submit()

    expect(mockApplyToEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
        referred: "ninguém",
        bond: "Posso ir sozinhe.",
        applicationDate: expect.any(Date),
      }),
      expect.anything(),
    )
  })

  it("carries nothing the form did not ask", async () => {
    await submit({ ...filledIn, skipEmail: true, permissions: ["admin.panel"] })

    const [payload] = mockApplyToEvent.mock.calls[0]

    expect(payload).not.toHaveProperty("skipEmail")
    expect(payload).not.toHaveProperty("permissions")
  })

  it("names the question it turned down, with its own message", async () => {
    const { body } = await submit({ ...filledIn, referred: "" })

    expect(body.ok).toBe(false)
    expect(body.errors?.map((error) => error.questionId)).toEqual(["referred"])
    expect(mockApplyToEvent).not.toHaveBeenCalled()
  })

  it("says whether the e-mail went out", async () => {
    mockApplyToEvent.mockResolvedValue({
      success: true,
      data: { emailSent: false },
    } as never)

    const { body } = await submit()

    expect(body).toEqual({ ok: true, emailSent: false })
  })

  it("passes on the reason an application was refused", async () => {
    mockApplyToEvent.mockResolvedValue({
      success: false,
      errors: [{ message: "Inscrições encerradas" }],
    } as never)

    const { body } = await submit()

    expect(body.ok).toBe(false)
    expect(body.message).toBe("Inscrições encerradas")
  })

  it("blames nobody for a body it cannot read", async () => {
    const { response, body } = await submit("not json")

    expect(response.status).toBe(400)
    expect(body).toEqual({ ok: false, errors: [] })
  })

  // `null` and `"ninguém"` are both valid JSON, so they walk past the parse and
  // reach the reading of answers off them.
  it("blames nobody for a body that is not a set of answers", async () => {
    for (const body of ["null", '"ninguém"', "42"]) {
      const answered = await submit(body)

      expect(answered.response.status).toBe(400)
      expect(answered.body).toEqual({ ok: false, errors: [] })
    }

    expect(mockApplyToEvent).not.toHaveBeenCalled()
  })

  it("writes the answer the schema made, not the one that arrived", async () => {
    await submit({ ...filledIn, referred: "  ninguém  " })

    const [payload] = mockApplyToEvent.mock.calls[0]

    expect(payload).toMatchObject({ referred: "ninguém" })
  })
})
