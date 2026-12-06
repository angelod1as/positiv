import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { rulesQuizQuery } from "./rules-quiz-query"
import { rulesQuizSchema } from "./rules-quiz.schema"

describe("the published rules quiz in production", () => {
  it("can be passed once it is published", async () => {
    const document = await createProductionReadClient().fetch(rulesQuizQuery)

    // The quiz reaches production through a migration run after this ships;
    // until then the app grades against the quiz in code. Once present it must
    // be a quiz someone can pass.
    if (document === null || document === undefined) return

    const result = rulesQuizSchema.safeParse(document)
    expect(result.error?.issues ?? []).toEqual([])
  })
})
