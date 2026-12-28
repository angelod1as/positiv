import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { TextareaField } from "./textarea-field"

describe("TextareaField", () => {
  it("takes several lines under its label", async () => {
    const user = userEvent.setup()
    render(<TextareaField label="Conte sobre você" />)

    const field = screen.getByRole("textbox", { name: "Conte sobre você" })
    await user.type(field, "Oi{Enter}tudo bem")

    expect(field).toHaveValue("Oi\ntudo bem")
  })

  it("is invalid and described by the error", () => {
    render(
      <TextareaField
        label="Conte sobre você"
        error="Escreva ao menos uma frase"
      />,
    )

    const field = screen.getByLabelText("Conte sobre você")
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription("Escreva ao menos uma frase")
  })
})
