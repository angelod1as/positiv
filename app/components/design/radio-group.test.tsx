import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { RadioGroup } from "./radio-group"

const options = [
  { value: "sim", label: "Sim, já fui" },
  { value: "nao", label: "Ainda não" },
  { value: "talvez", label: "Não lembro", disabled: true },
]

describe("RadioGroup", () => {
  it("is a group named by its label", () => {
    render(<RadioGroup label="Já foi a um evento?" options={options} />)

    expect(
      screen.getByRole("radiogroup", { name: "Já foi a um evento?" }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("radio")).toHaveLength(3)
  })

  it("moves the choice with the arrow keys", async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    render(
      <RadioGroup
        label="Já foi a um evento?"
        options={options}
        defaultValue="sim"
        onValueChange={onValueChange}
      />,
    )

    await user.tab()
    expect(screen.getByRole("radio", { name: "Sim, já fui" })).toHaveFocus()
    // Radix checks the radio that takes focus while an arrow key is down, so
    // the key is held until then, as a real keypress does.
    await user.keyboard("{ArrowDown>}")
    await user.keyboard("{/ArrowDown}")

    expect(screen.getByRole("radio", { name: "Ainda não" })).toBeChecked()
    expect(onValueChange).toHaveBeenCalledWith("nao")
  })

  it("chooses by clicking an option's label", async () => {
    const user = userEvent.setup()
    render(<RadioGroup label="Já foi a um evento?" options={options} />)

    await user.click(screen.getByText("Ainda não"))

    expect(screen.getByRole("radio", { name: "Ainda não" })).toBeChecked()
  })

  it("is described by the error", () => {
    render(
      <RadioGroup
        label="Já foi a um evento?"
        options={options}
        error="Escolha uma das opções"
      />,
    )

    expect(
      screen.getByRole("radiogroup", { name: "Já foi a um evento?" }),
    ).toHaveAccessibleDescription("Escolha uma das opções")
  })

  it("works with values that are not valid ids", async () => {
    const user = userEvent.setup()
    render(
      <RadioGroup
        label="Faixa de idade"
        options={[
          { value: "18 a 25", label: "De 18 a 25" },
          { value: "26 ou mais", label: "26 ou mais" },
        ]}
      />,
    )

    await user.click(screen.getByText("26 ou mais"))

    expect(screen.getByRole("radio", { name: "26 ou mais" })).toBeChecked()
  })
})
