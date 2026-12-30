import { describe, expect, it } from "vitest"
import { cn } from "./utils"

describe("cn", () => {
  it("keeps a design text size next to a text color", () => {
    expect(cn("text-body text-ink")).toBe("text-body text-ink")
    expect(cn("text-label", "text-soft")).toBe("text-label text-soft")
    expect(cn("text-card-title text-acc")).toBe("text-card-title text-acc")
  })

  it("lets a later text size replace an earlier one", () => {
    expect(cn("text-xs", "text-support")).toBe("text-support")
    expect(cn("text-cover", "text-section")).toBe("text-section")
  })
})
