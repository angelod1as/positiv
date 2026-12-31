import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Select } from "./select"

describe("Select", () => {
  // A fixed gray text left the chosen option nearly invisible on the dark
  // theme (WEB-185); the text must follow the theme's foreground color.
  it("takes its text color from the theme, not a fixed gray", () => {
    render(
      <Select aria-label="Status">
        <option>Finalizado</option>
      </Select>,
    )

    const select = screen.getByRole("combobox", { name: "Status" })
    expect(select).toHaveClass("text-foreground")
    expect(select.className).not.toMatch(/text-gray-/)
  })
})
