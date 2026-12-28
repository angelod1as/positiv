import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { SelectField } from "./select-field"

const options = [
  { value: "sp", label: "São Paulo" },
  { value: "rj", label: "Rio de Janeiro" },
  { value: "bh", label: "Belo Horizonte" },
]

describe("SelectField", () => {
  it("opens and picks an option with the keyboard only", async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    render(
      <SelectField
        label="Cidade"
        placeholder="Escolha uma cidade"
        options={options}
        onValueChange={onValueChange}
      />,
    )

    await user.tab()
    expect(screen.getByRole("combobox", { name: "Cidade" })).toHaveFocus()

    await user.keyboard("{Enter}")
    expect(await screen.findByRole("listbox")).toBeInTheDocument()

    await user.keyboard("{ArrowDown}{Enter}")

    expect(onValueChange).toHaveBeenCalledWith("rj")
    expect(screen.getByRole("combobox", { name: "Cidade" })).toHaveTextContent(
      "Rio de Janeiro",
    )
  })

  it("is invalid and described by the error", () => {
    render(
      <SelectField
        label="Cidade"
        options={options}
        error="Escolha a cidade onde você mora"
      />,
    )

    const trigger = screen.getByRole("combobox", { name: "Cidade" })
    expect(trigger).toHaveAttribute("aria-invalid", "true")
    expect(trigger).toHaveAccessibleDescription(
      "Escolha a cidade onde você mora",
    )
  })

  it("sends its value with the form under its name", () => {
    const { container } = render(
      <form>
        <SelectField
          label="Cidade"
          name="cidade"
          options={options}
          defaultValue="bh"
        />
      </form>,
    )

    const form = container.querySelector("form") as HTMLFormElement
    expect(new FormData(form).get("cidade")).toBe("bh")
  })

  it("cannot be opened while disabled", async () => {
    const user = userEvent.setup()
    render(<SelectField label="Cidade" options={options} disabled />)

    await user.click(screen.getByRole("combobox", { name: "Cidade" }))

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })
})
