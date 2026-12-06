import { describe, expect, it } from "vitest"

import { codeRulesQuiz } from "./rules-quiz"
import { rulesQuizItems } from "./rules-quiz-items"

describe("rulesQuizItems", () => {
  it("writes the opening question first, keyed by its id", () => {
    const [first] = rulesQuizItems(codeRulesQuiz())

    expect(first).toEqual(
      expect.objectContaining({
        _type: "rulesQuizQuestion",
        _key: "trigger",
        key: "trigger",
        kind: "single",
      }),
    )
  })
})
