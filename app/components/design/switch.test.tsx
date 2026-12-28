import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Switch } from "./switch"

describe("Switch", () => {
  it("turns on and off from the keyboard", async () => {
    const onCheckedChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Switch label="Receber novidades" onCheckedChange={onCheckedChange} />,
    )

    const toggle = screen.getByRole("switch", { name: "Receber novidades" })
    await user.tab()
    await user.keyboard(" ")
    expect(toggle).toBeChecked()

    await user.keyboard("{Enter}")
    expect(toggle).not.toBeChecked()
    expect(onCheckedChange).toHaveBeenLastCalledWith(false)
  })

  it("turns on by clicking its label and is described by the hint", async () => {
    const user = userEvent.setup()
    render(<Switch label="Receber novidades" hint="Um e-mail por mês" />)

    const toggle = screen.getByRole("switch", { name: "Receber novidades" })
    await user.click(screen.getByText("Receber novidades"))

    expect(toggle).toBeChecked()
    expect(toggle).toHaveAccessibleDescription("Um e-mail por mês")
  })
})
