import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { rulesQuizQuery } from "./rules-quiz-query"
import { rulesQuizSchema } from "./rules-quiz.schema"

describe("the published rules quiz in production", () => {
  it("is published and can be passed", async () => {
    const document = await createProductionReadClient().fetch(rulesQuizQuery)

    const result = rulesQuizSchema.safeParse(document)
    expect(result.error?.issues ?? []).toEqual([])
  })
})
