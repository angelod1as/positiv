import { describe, expect, it } from "vitest"
import { RATING_SCORES, ratingSchema } from "./rating"

describe("ratingSchema", () => {
  it("offers the scores from 1 to 5", () => {
    expect(RATING_SCORES).toEqual([1, 2, 3, 4, 5])
  })

  it.each(RATING_SCORES)("accepts a score of %i", (score) => {
    expect(
      ratingSchema({ required: true, comment: "none" }).safeParse({ score })
        .success,
    ).toBe(true)
  })

  it.each([0, 6, 2.5, "3"])("refuses a score of %j", (score) => {
    expect(
      ratingSchema({ required: true, comment: "none" }).safeParse({ score })
        .success,
    ).toBe(false)
  })

  it("lets an optional rating be skipped", () => {
    expect(
      ratingSchema({ required: false, comment: "optional" }).safeParse(
        undefined,
      ).success,
    ).toBe(true)
  })
})
