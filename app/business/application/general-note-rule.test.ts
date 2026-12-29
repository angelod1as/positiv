import { describe, expect, it } from "vitest"
import { lacksRequiredGeneralNote } from "./general-note-rule"

describe("lacksRequiredGeneralNote", () => {
  it.each(["approved_with_reservations", "rejected"] as const)(
    "is true for %s with no note",
    (status) => {
      expect(lacksRequiredGeneralNote({ status, note: null })).toBe(true)
      expect(lacksRequiredGeneralNote({ status, note: "" })).toBe(true)
      expect(lacksRequiredGeneralNote({ status, note: "  \n " })).toBe(true)
    },
  )

  it.each(["approved_with_reservations", "rejected"] as const)(
    "is false for %s with a note",
    (status) => {
      expect(lacksRequiredGeneralNote({ status, note: "Motivo" })).toBe(false)
    },
  )

  it.each(["pending", "approved"] as const)(
    "is false for %s even with no note",
    (status) => {
      expect(lacksRequiredGeneralNote({ status, note: null })).toBe(false)
    },
  )
})
