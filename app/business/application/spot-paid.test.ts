import { describe, expect, it } from "vitest"
import { applicationStatusForSpot } from "./spot-paid"

// WEB-187: a staff or social spot is in the party without money, so choosing
// one moves the application to paid, never back from past the payment.
describe("applicationStatusForSpot", () => {
  it.each(["staff", "social"] as const)(
    "moves an application to paid when the spot becomes %s",
    (spotType) => {
      expect(
        applicationStatusForSpot({
          spotType,
          previousSpotType: "regular",
          applicationStatus: "talking",
        }),
      ).toBe("paid")
    },
  )

  it("moves a new staff or social application to paid", () => {
    expect(
      applicationStatusForSpot({
        spotType: "staff",
        previousSpotType: null,
        applicationStatus: "pending",
      }),
    ).toBe("paid")
  })

  it.each(["paid", "sent_rules", "finalised"] as const)(
    "leaves an application already at %s where it is",
    (applicationStatus) => {
      expect(
        applicationStatusForSpot({
          spotType: "social",
          previousSpotType: "regular",
          applicationStatus,
        }),
      ).toBe(applicationStatus)
    },
  )

  it("leaves a regular spot's application alone", () => {
    expect(
      applicationStatusForSpot({
        spotType: "regular",
        previousSpotType: "staff",
        applicationStatus: "talking",
      }),
    ).toBe("talking")
  })

  it("leaves the application alone when the spot did not change", () => {
    // An admin who moved a social person back by hand is not overruled by a
    // save that only resends the same spot.
    expect(
      applicationStatusForSpot({
        spotType: "social",
        previousSpotType: "social",
        applicationStatus: "talking",
      }),
    ).toBe("talking")
  })
})
