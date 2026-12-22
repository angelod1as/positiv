import { describe, expect, it } from "vitest"
import { formatMonthYear } from "./format-month-year"

describe("formatMonthYear", () => {
  it("writes the short month and the year", () => {
    expect(formatMonthYear("2024-03-15T22:00:00.000Z")).toBe("mar. 2024")
  })

  it("reads the date in São Paulo", () => {
    expect(formatMonthYear("2024-04-01T02:00:00.000Z")).toBe("mar. 2024")
  })
})
