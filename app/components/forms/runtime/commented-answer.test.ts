import { describe, expect, it } from "vitest"
import { zod } from "~/lib/helpers/zod"
import { commentedAnswerSchema } from "./commented-answer"
import { RATING_SCORES } from "./rating"

const score = zod.union(RATING_SCORES.map((value) => zod.literal(value)))

const schemaFor = (
  required: boolean,
  comment: "none" | "optional" | "required",
) => commentedAnswerSchema("score", score, { required, comment })

const messageOf = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0].message

describe("commentedAnswerSchema", () => {
  describe("a required answer", () => {
    it("refuses a question nobody answered", () => {
      const result = schemaFor(true, "optional").safeParse(undefined)

      expect(messageOf(result)).toBe("Escolha uma opção")
    })

    it("refuses a comment without the answer", () => {
      const result = schemaFor(true, "optional").safeParse({ comment: "Oi" })

      expect(messageOf(result)).toBe("Escolha uma opção")
    })

    it("accepts the answer alone when the comment is optional", () => {
      expect(schemaFor(true, "optional").safeParse({ score: 4 }).success).toBe(
        true,
      )
    })

    it("refuses a value the answer does not offer", () => {
      expect(schemaFor(true, "optional").safeParse({ score: 6 }).success).toBe(
        false,
      )
    })
  })

  describe("an optional answer", () => {
    it("lets the question be skipped", () => {
      expect(schemaFor(false, "optional").safeParse(undefined).success).toBe(
        true,
      )
      expect(schemaFor(false, "optional").safeParse({}).success).toBe(true)
    })

    it("accepts a comment without the answer", () => {
      expect(
        schemaFor(false, "optional").safeParse({ comment: "Sem nota" }).success,
      ).toBe(true)
    })
  })

  describe("a required comment", () => {
    it("refuses the answer without the comment", () => {
      const result = schemaFor(true, "required").safeParse({ score: 3 })

      expect(messageOf(result)).toBe("Escreva um comentário")
    })

    it("refuses a comment of blank space", () => {
      const result = schemaFor(true, "required").safeParse({
        score: 3,
        comment: "   ",
      })

      expect(messageOf(result)).toBe("Escreva um comentário")
    })

    it("asks for the comment even when the answer may be skipped", () => {
      expect(messageOf(schemaFor(false, "required").safeParse(undefined))).toBe(
        "Escreva um comentário",
      )
      expect(
        schemaFor(false, "required").safeParse({ comment: "Só isso" }).success,
      ).toBe(true)
    })
  })

  it("reads multiple choices with nothing ticked as unanswered", () => {
    const choices = zod.array(zod.string())
    const required = commentedAnswerSchema("choices", choices, {
      required: true,
      comment: "optional",
    })

    expect(messageOf(required.safeParse({ choices: [] }))).toBe(
      "Escolha uma opção",
    )
    expect(required.safeParse({ choices: ["sim"] }).success).toBe(true)
  })

  it("refuses a comment past 5000 characters", () => {
    const result = schemaFor(true, "optional").safeParse({
      score: 5,
      comment: "a".repeat(5001),
    })

    expect(messageOf(result)).toBe("O comentário pode ter até 5000 caracteres")
  })

  it("refuses a comment where the question takes none", () => {
    expect(
      schemaFor(true, "none").safeParse({ score: 5, comment: "Oi" }).success,
    ).toBe(false)
  })
})
