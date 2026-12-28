import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Checkbox } from "./checkbox"

describe("Checkbox", () => {
  it("toggles by clicking its label", async () => {
    const onCheckedChange = vi.fn()
    const user = userEvent.setup()
    render(<Checkbox label="Li as regras" onCheckedChange={onCheckedChange} />)

    await user.click(screen.getByText("Li as regras"))

    expect(screen.getByRole("checkbox", { name: "Li as regras" })).toBeChecked()
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it("toggles with the space bar", async () => {
    const user = userEvent.setup()
    render(<Checkbox label="Li as regras" />)

    await user.tab()
    await user.keyboard(" ")

    expect(screen.getByRole("checkbox", { name: "Li as regras" })).toBeChecked()
  })

  it("is invalid and described by the error", () => {
    render(<Checkbox label="Li as regras" error="Marque para continuar" />)

    const box = screen.getByRole("checkbox", { name: "Li as regras" })
    expect(box).toHaveAttribute("aria-invalid", "true")
    expect(box).toHaveAccessibleDescription("Marque para continuar")
  })

  it("cannot be changed while disabled", async () => {
    const user = userEvent.setup()
    render(<Checkbox label="Li as regras" disabled />)

    await user.click(screen.getByText("Li as regras"))

    expect(
      screen.getByRole("checkbox", { name: "Li as regras" }),
    ).not.toBeChecked()
  })
})
