import { describe, expect, it } from "vitest"
import { calculateDerivedDates } from "./calculate-derived-dates"

describe("calculateDerivedDates", () => {
  it("ends payment 10 days before the party at 22:00", () => {
    const dates = calculateDerivedDates("2026-12-30T22:00")

    expect(dates.time_payment_end).toBe("2026-12-20T22:00")
  })

  it("starts payment 21 days before the party at 08:00", () => {
    const dates = calculateDerivedDates("2026-12-30T22:00")

    expect(dates.time_payment_start).toBe("2026-12-09T08:00")
  })
})
