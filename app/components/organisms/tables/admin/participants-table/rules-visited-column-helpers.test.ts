import { describe, expect, it } from "vitest"
import {
  rulesVisitedFilterValue,
  rulesVisitedOptions,
} from "./rules-visited-column-helpers"

describe("rules visited filter (WEB-179)", () => {
  it("files someone with a visit under yes", () => {
    expect(
      rulesVisitedFilterValue({ rules_visited_at: "2026-12-30T15:30:00.000Z" }),
    ).toBe("true")
  })

  it("files someone with no visit under no", () => {
    expect(rulesVisitedFilterValue({ rules_visited_at: null })).toBe("false")
    expect(rulesVisitedFilterValue(undefined)).toBe("false")
  })

  it("offers yes and no", () => {
    expect(rulesVisitedOptions).toEqual([
      { value: "true", name: "Sim", label: "Sim" },
      { value: "false", name: "Não", label: "Não" },
    ])
  })
})
