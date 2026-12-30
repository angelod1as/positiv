import { describe, expect, it } from "vitest"
import type { PageSection } from "~/business/cms/page.schema"
import { renderNewDesignSection } from "./new-design-section"

const render = (section: PageSection) =>
  renderNewDesignSection(section, undefined, undefined, false, null)

describe("renderNewDesignSection", () => {
  it("draws nothing for a placeholder, so today's placeholder takes over", () => {
    expect(
      render({ _type: "placeholder", missing: ["title"] } as PageSection),
    ).toBeUndefined()
  })

  it.each([
    "nextEvents",
    "about",
    "testimonials",
    "ctaBanner",
    "founders",
    "feedback",
    "richTextSection",
    "imageSection",
    "videoSection",
    "statsSection",
    "chartSection",
    "callout",
    "sideBySide",
    "systemComponent",
    "rulesSection",
  ] as const)("draws a %s in the new design", (type) => {
    expect(render({ _type: type, _key: "k" } as PageSection)).toBeDefined()
  })
})
