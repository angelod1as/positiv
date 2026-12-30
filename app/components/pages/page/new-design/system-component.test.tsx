import { describe, expect, it } from "vitest"
import { analyticsOptOutCopy } from "~/copy/privacy"
import { renderWithRouter, screen } from "~/test/test-utils"
import { SystemComponent } from "./system-component"

describe("SystemComponent", () => {
  it("renders the Platform piece the Editor placed", () => {
    renderWithRouter(
      <SystemComponent
        content={{
          _type: "systemComponent",
          _key: "s",
          component: "analyticsOptOut",
        }}
      />,
    )

    expect(
      screen.getByRole("button", { name: analyticsOptOutCopy.optOut }),
    ).toBeInTheDocument()
  })
})
