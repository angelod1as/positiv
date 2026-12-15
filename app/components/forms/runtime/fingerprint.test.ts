import { describe, expect, it } from "vitest"
import { fingerprint } from "./fingerprint"

describe("fingerprint", () => {
  it("is the same for the same questions", () => {
    expect(fingerprint([{ key: "a", text: "A?" }])).toBe(
      fingerprint([{ key: "a", text: "A?" }]),
    )
  })

  it("changes with the wording", () => {
    expect(fingerprint([{ key: "a", text: "A?" }])).not.toBe(
      fingerprint([{ key: "a", text: "A!" }]),
    )
  })
})
