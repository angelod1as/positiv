import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import { action } from "./verify-rules-quiz"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/lib/supabase/db.server", () => ({
  db: {
    selectFrom: vi.fn(),
  },
}))

vi.mock("~/business/application/rules-session.server", () => ({
  rulesSessionStorage: {
    getSession: vi.fn(),
    commitSession: vi.fn(),
  },
}))

vi.mock("~/business/profile/is-veteran.server", () => ({
  isVeteran: vi.fn(),
}))

vi.mock("~/business/cms/load-rules-quiz.server", async () => {
  const { codeRulesQuiz } = await import("~/business/cms/rules-quiz")
  return { loadRulesQuiz: vi.fn().mockResolvedValue(codeRulesQuiz()) }
})

import { db } from "~/lib/supabase/db.server"

const mockKysely = vi.mocked(db)

import { getUserContext } from "~/business/auth/auth.server"
import { isVeteran } from "~/business/profile/is-veteran.server"
import { rulesSessionStorage } from "~/business/application/rules-session.server"
import { getRulesFormQuestions } from "~/components/forms/custom/rules/rules-questions"
import { loadRulesQuiz } from "~/business/cms/load-rules-quiz.server"
import { codeRulesQuiz, type RulesQuiz } from "~/business/cms/rules-quiz"

const mockGetSession = vi.mocked(rulesSessionStorage.getSession)
const mockCommitSession = vi.mocked(rulesSessionStorage.commitSession)
const mockGetUserContext = vi.mocked(getUserContext)
const mockIsVeteran = vi.mocked(isVeteran)
const mockLoadRulesQuiz = vi.mocked(loadRulesQuiz)

const rightAnswersTo = (...ids: string[]) =>
  Object.fromEntries(
    Object.entries(rightAnswers()).filter(([id]) => ids.includes(id)),
  )

const rightAnswers = () =>
  Object.fromEntries(
    Object.entries(getRulesFormQuestions()).map(([id, question]) => [
      id,
      question.answers.correct.length === 1
        ? question.answers.correct[0]
        : question.answers.correct,
    ]),
  )

const postAnswers = async (answers: Record<string, unknown>) => {
  const request = new Request("http://localhost/api/events/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c/rules-quiz", {
    method: "POST",
    body: JSON.stringify(answers),
    headers: { "Content-Type": "application/json" },
  })

  const response = (await action({
    request,
    url: new URL(request.url),
    pattern: "/api/events/:id/rules-quiz",
    params: { id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" },
    context: {} as never,
  })) as Response

  return {
    response,
    body: (await response.json()) as {
      ok: boolean
      errors?: { questionId: string; message: string }[]
    },
  }
}

describe("the rules quiz check", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockKysely.selectFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          executeTakeFirst: vi
            .fn()
            .mockResolvedValue({ id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" }),
        }),
      }),
    })

    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
      set: vi.fn(),
    } as never)
    mockCommitSession.mockResolvedValue("__session_rules=signed")
    mockGetUserContext.mockResolvedValue({
      currentProfile: { id: "profile-1" },
    } as never)
    mockIsVeteran.mockResolvedValue(false)
  })

  it("turns down a post that answers nothing", async () => {
    const { body } = await postAnswers({})

    expect(body.ok).toBe(false)
    expect(body.errors).toHaveLength(
      Object.keys(getRulesFormQuestions()).length,
    )
  })

  it("opens no gate for a post that answers nothing", async () => {
    await postAnswers({})

    expect(mockCommitSession).not.toHaveBeenCalled()
  })

  it("names the question it turned down, with its own message", async () => {
    const quiz = getRulesFormQuestions()
    const { body } = await postAnswers({
      ...rightAnswers(),
      phone: quiz.phone.answers.incorrect[0],
    })

    expect(body.ok).toBe(false)
    expect(body.errors).toEqual([
      { questionId: "phone", message: "Você escolheu a resposta errada" },
    ])
  })

  it("lets a fully right quiz through", async () => {
    const { body } = await postAnswers(rightAnswers())

    expect(body).toEqual({ ok: true })
  })

  it("names the event the quiz was passed for", async () => {
    const set = vi.fn()
    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
      set,
    } as never)

    const { response } = await postAnswers(rightAnswers())

    expect(set).toHaveBeenCalledWith("rulesCorrect", ["3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"])
    expect(response.headers.get("Set-Cookie")).toBe("__session_rules=signed")
  })

  it("keeps the events already passed", async () => {
    const set = vi.fn()
    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(["456"]),
      set,
    } as never)

    await postAnswers(rightAnswers())

    expect(set).toHaveBeenCalledWith("rulesCorrect", ["456", "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"])
  })

  it("names an event once, however many times the quiz is passed", async () => {
    const set = vi.fn()
    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(["3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"]),
      set,
    } as never)

    await postAnswers(rightAnswers())

    expect(set).toHaveBeenCalledWith("rulesCorrect", ["3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"])
  })
})

describe("the rules quiz check for someone who has been to a Positiv", () => {
  const quiz = getRulesFormQuestions()
  const twoOthers = Object.keys(quiz)
    .filter((id) => id !== "trigger")
    .slice(0, 2)

  beforeEach(() => {
    vi.clearAllMocks()

    mockKysely.selectFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          executeTakeFirst: vi.fn().mockResolvedValue({ id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" }),
        }),
      }),
    })

    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
      set: vi.fn(),
    } as never)
    mockCommitSession.mockResolvedValue("__session_rules=signed")
    mockGetUserContext.mockResolvedValue({
      currentProfile: { id: "profile-1" },
    } as never)
    mockIsVeteran.mockResolvedValue(true)
  })

  it("asks the database whether the person is a veteran instead of believing the post", async () => {
    await postAnswers(rightAnswersTo("trigger", ...twoOthers))

    expect(mockIsVeteran).toHaveBeenCalledWith("profile-1")
  })

  it("lets three right answers through", async () => {
    const { body } = await postAnswers(
      rightAnswersTo("trigger", ...twoOthers),
    )

    expect(body).toEqual({ ok: true })
  })

  it("still turns down a wrong answer among the three", async () => {
    const { body } = await postAnswers({
      ...rightAnswersTo("trigger", ...twoOthers),
      [twoOthers[0]]: quiz[twoOthers[0] as keyof typeof quiz].answers
        .incorrect[0],
    })

    expect(body.ok).toBe(false)
    expect(body.errors?.map((error) => error.questionId)).toEqual([
      twoOthers[0],
    ])
  })

  it("turns down a run that never said it was doing fine", async () => {
    const { body } = await postAnswers(
      rightAnswersTo(...Object.keys(quiz).filter((id) => id !== "trigger")
        .slice(0, 3)),
    )

    expect(body.ok).toBe(false)
    expect(body.errors?.map((error) => error.questionId)).toContain("trigger")
  })

  it("turns down fewer answers than the short run asks for", async () => {
    const { body } = await postAnswers(rightAnswersTo("trigger", twoOthers[0]))

    expect(body.ok).toBe(false)
  })

  it("lets the whole quiz through, for a veteran who tripped and walked it", async () => {
    const { body } = await postAnswers(rightAnswers())

    expect(body).toEqual({ ok: true })
  })

  it("holds someone who has never been to the whole quiz", async () => {
    mockIsVeteran.mockResolvedValue(false)

    const { body } = await postAnswers(
      rightAnswersTo("trigger", ...twoOthers),
    )

    expect(body.ok).toBe(false)
  })
})

describe("the rules quiz check against a published quiz", () => {
  const question = (id: string) => ({
    question: `Pergunta ${id}?`,
    kind: "single" as const,
    answers: { correct: [`Certa ${id}`], incorrect: [`Errada ${id}`] },
  })

  const published: RulesQuiz = {
    opening: "abertura",
    questions: Object.fromEntries(
      ["abertura", "dois", "tres", "quatro"].map((id) => [id, question(id)]),
    ),
  }

  const publishedAnswers = (...ids: string[]) =>
    Object.fromEntries(ids.map((id) => [id, `Certa ${id}`]))

  beforeEach(() => {
    vi.clearAllMocks()

    mockKysely.selectFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          executeTakeFirst: vi.fn().mockResolvedValue({ id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" }),
        }),
      }),
    })

    mockGetSession.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
      set: vi.fn(),
    } as never)
    mockCommitSession.mockResolvedValue("__session_rules=signed")
    mockGetUserContext.mockResolvedValue({
      currentProfile: { id: "profile-1" },
    } as never)
    mockIsVeteran.mockResolvedValue(false)
    mockLoadRulesQuiz.mockResolvedValue(published)
  })

  it("lets the published right answers through", async () => {
    const { body } = await postAnswers(
      publishedAnswers("abertura", "dois", "tres", "quatro"),
    )

    expect(body).toEqual({ ok: true })
  })

  it("no longer accepts the quiz in code once another one is published", async () => {
    const { body } = await postAnswers(rightAnswers())

    expect(body.ok).toBe(false)
  })

  it("lets a veteran through on the published opening question and two more", async () => {
    mockIsVeteran.mockResolvedValue(true)

    const { body } = await postAnswers(publishedAnswers("abertura", "dois", "tres"))

    expect(body).toEqual({ ok: true })
  })

  it("holds a veteran who skipped the published opening question", async () => {
    mockIsVeteran.mockResolvedValue(true)

    const { body } = await postAnswers(publishedAnswers("dois", "tres", "quatro"))

    expect(body.ok).toBe(false)
  })

  afterAll(() => {
    mockLoadRulesQuiz.mockResolvedValue(codeRulesQuiz())
  })
})
