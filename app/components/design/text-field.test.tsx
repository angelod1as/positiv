import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { TextField } from "./text-field"

describe("TextField", () => {
  it("is named by its label and takes typing", async () => {
    const user = userEvent.setup()
    render(<TextField label="Nome" name="nome" />)

    const field = screen.getByLabelText("Nome")
    await user.type(field, "Ana")

    expect(field).toHaveValue("Ana")
    expect(field).toHaveAttribute("name", "nome")
  })

  it("describes itself with the hint while valid", () => {
    render(<TextField label="Nome" hint="Como quer ser chamade" />)

    const field = screen.getByLabelText("Nome")
    expect(field).toHaveAccessibleDescription("Como quer ser chamade")
    expect(field).toBeValid()
  })

  it("is invalid and described by the error, after the hint", () => {
    render(
      <TextField
        label="E-mail"
        hint="Usamos para mandar o ingresso"
        error="Escreva um e-mail, como nome@exemplo.com"
      />,
    )

    const field = screen.getByLabelText("E-mail")
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription(
      "Usamos para mandar o ingresso Escreva um e-mail, como nome@exemplo.com",
    )
  })

  it("keeps an id it is given, so a form can point at it", () => {
    render(<TextField id="email" label="E-mail" />)

    expect(screen.getByLabelText("E-mail")).toHaveAttribute("id", "email")
  })

  it("keeps a description the caller adds next to the hint and error", () => {
    render(
      <>
        <p id="extra">Só usamos para o ingresso</p>
        <TextField
          label="E-mail"
          hint="Usamos para mandar o ingresso"
          error="Escreva um e-mail"
          aria-describedby="extra"
        />
      </>,
    )

    const field = screen.getByLabelText("E-mail")
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription(
      "Só usamos para o ingresso Usamos para mandar o ingresso Escreva um e-mail",
    )
  })

  it("stays invalid while it has an error, whatever the caller says", () => {
    render(
      <TextField
        label="E-mail"
        error="Escreva um e-mail"
        aria-invalid={false}
      />,
    )

    expect(screen.getByLabelText("E-mail")).toBeInvalid()
  })
})
