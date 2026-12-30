import { describe, expect, it } from "vitest"
import type { PageSection } from "~/business/cms/page.schema"
import { renderNewDesignSection } from "./new-design-section"

describe("renderNewDesignSection", () => {
  it("draws nothing for a type with no new design yet, so today's component takes over", () => {
    const banner = {
      _type: "ctaBanner",
      _key: "c",
    } as PageSection

    expect(renderNewDesignSection(banner, undefined, undefined)).toBeUndefined()
  })
})
