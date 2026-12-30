import axe from "axe-core"
import { describe, expect, it } from "vitest"
import { renderWithDataRouter } from "~/test/test-utils"
import { StructureComponentsDemo } from "./structure-components-demo"
import { ThemePanels } from "./theme-panels"

// What e2e/utils/accessibility.ts checks: WCAG 2.2 A and AA.
const WCAG_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

describe("StructureComponentsDemo", () => {
  it("has no WCAG A or AA violations in either theme", async () => {
    const { container } = renderWithDataRouter(
      <ThemePanels title="Estrutura">
        {(portalContainer) => (
          <StructureComponentsDemo
            portalContainer={portalContainer}
            siteSettings={null}
          />
        )}
      </ThemePanels>,
    )

    const results = await axe.run(container, {
      runOnly: { type: "tag", values: WCAG_AA_TAGS },
      // jsdom paints nothing, so contrast is checked by
      // app/design-tokens.test.ts and in the browser instead.
      rules: { "color-contrast": { enabled: false } },
    })

    expect(
      results.violations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map((node) => node.html),
      })),
    ).toEqual([])
  })
})
