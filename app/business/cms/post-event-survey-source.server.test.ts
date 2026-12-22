import { afterEach, describe, expect, it, vi } from "vitest"
import { logger } from "~/lib/logger/logger.server"
import { postEventSurveyQuery } from "./post-event-survey-query"
import { getPostEventSurvey } from "./post-event-survey-source.server"

vi.mock("~/lib/logger/logger.server", () => ({ logger: { error: vi.fn() } }))

const survey = {
  questions: [
    {
      key: "sugestao",
      text: "Alguma sugestão?",
      answerType: "text",
      required: false,
    },
  ],
}

function clientReturning(document: unknown) {
  return { fetch: vi.fn().mockResolvedValue(document) }
}

afterEach(() => {
  vi.clearAllMocks()
})

describe("getPostEventSurvey", () => {
  it("reads the survey with the survey query", async () => {
    const client = clientReturning(survey)

    expect(await getPostEventSurvey(client)).toEqual({
      opening: null,
      items: [{ kind: "question", question: survey.questions[0] }],
      questions: survey.questions,
    })
    expect(client.fetch).toHaveBeenCalledWith(postEventSurveyQuery)
  })

  it("returns null and logs when the singleton is not published", async () => {
    expect(await getPostEventSurvey(clientReturning(null))).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      "The post-event survey is not published",
    )
  })

  it("returns null and logs why when the content breaks the contract", async () => {
    expect(
      await getPostEventSurvey(clientReturning({ questions: [] })),
    ).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      "The post-event survey failed validation",
      { error: expect.stringContaining("questions") },
    )
  })

  it("lets a Sanity failure reach the cache, which serves the last good survey", async () => {
    const client = { fetch: vi.fn().mockRejectedValue(new Error("down")) }

    await expect(getPostEventSurvey(client)).rejects.toThrow("down")
  })
})
