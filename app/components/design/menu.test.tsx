import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Button } from "./button"
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu"

function renderMenu(onSelect = vi.fn()) {
  render(
    <Menu trigger={<Button variant="outlined">Opções</Button>}>
      <MenuLabel>Candidatura</MenuLabel>
      <MenuItem onSelect={onSelect}>Ver regras</MenuItem>
      <MenuItem disabled>Trocar ingresso</MenuItem>
      <MenuSeparator />
      <MenuItem>Cancelar</MenuItem>
    </Menu>,
  )
  return onSelect
}

describe("Menu", () => {
  it("opens from the keyboard and moves with the arrows, past a disabled item", async () => {
    const user = userEvent.setup()
    renderMenu()

    await user.tab()
    await user.keyboard("{Enter}")

    expect(screen.getByRole("menu")).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Ver regras" })).toHaveFocus()

    await user.keyboard("{ArrowDown}")
    expect(screen.getByRole("menuitem", { name: "Cancelar" })).toHaveFocus()
  })

  it("acts on Enter and closes, focus back on its button", async () => {
    const user = userEvent.setup()
    const onSelect = renderMenu()
    const trigger = screen.getByRole("button", { name: "Opções" })

    await user.tab()
    await user.keyboard("{Enter}")
    await user.keyboard("{Enter}")

    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})

describe("MenuLabel", () => {
  it("keeps the label size next to its color", async () => {
    const user = userEvent.setup()
    renderMenu()

    await user.click(screen.getByRole("button", { name: "Opções" }))

    expect(screen.getByText("Candidatura")).toHaveClass("text-label", "text-soft")
  })
})
