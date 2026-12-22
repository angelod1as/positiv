import { afterEach, describe, expect, it, vi } from "vitest"
import { postEventSurveyCache } from "./post-event-survey-cache.server"

const fetch = vi.hoisted(() => vi.fn())

vi.mock("./sanity-client.server", () => ({
  createSanityClient: () => ({ fetch }),
}))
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

afterEach(() => {
  postEventSurveyCache.reset()
  vi.clearAllMocks()
})

describe("postEventSurveyCache", () => {
  it("reads the survey from Sanity once and serves it from memory", async () => {
    fetch.mockResolvedValue(survey)

    const read = { ...survey, opening: null }

    expect(await postEventSurveyCache.get()).toMatchObject(read)
    expect(await postEventSurveyCache.get()).toMatchObject(read)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
