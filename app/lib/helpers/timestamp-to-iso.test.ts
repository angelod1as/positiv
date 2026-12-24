import { describe, expect, it } from "vitest"
import { timestampToIso } from "./timestamp-to-iso"

describe("timestampToIso", () => {
  it("turns a Date into an ISO string", () => {
    expect(timestampToIso(new Date("2026-12-10T05:00:00Z"))).toBe(
      "2026-12-10T05:00:00.000Z",
    )
  })

  it("normalises a timestamp string", () => {
    expect(timestampToIso("2026-12-10 05:00:00+00")).toBe(
      "2026-12-10T05:00:00.000Z",
    )
  })

  it("keeps null", () => {
    expect(timestampToIso(null)).toBeNull()
  })
})
