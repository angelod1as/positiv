import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Button } from "./button"

describe("Button", () => {
  it("runs its action on click and from the keyboard", async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(<Button onClick={onClick}>Enviar</Button>)

    await user.click(screen.getByRole("button", { name: "Enviar" }))
    await user.keyboard("{Enter}")
    await user.keyboard(" ")

    expect(onClick).toHaveBeenCalledTimes(3)
  })

  it("does nothing while disabled", async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(
      <Button disabled onClick={onClick}>
        Enviar
      </Button>,
    )

    await user.click(screen.getByRole("button", { name: "Enviar" }))

    expect(onClick).not.toHaveBeenCalled()
  })

  it("is a plain button, not a submit, unless asked", () => {
    render(
      <form>
        <Button>Voltar</Button>
        <Button type="submit">Enviar</Button>
      </form>,
    )

    expect(screen.getByRole("button", { name: "Voltar" })).toHaveAttribute(
      "type",
      "button",
    )
    expect(screen.getByRole("button", { name: "Enviar" })).toHaveAttribute(
      "type",
      "submit",
    )
  })

  it("lends its look to a link", () => {
    render(
      <Button asChild variant="outlined">
        <a href="/eventos">Ver eventos</a>
      </Button>,
    )

    expect(screen.getByRole("link", { name: "Ver eventos" })).toHaveAttribute(
      "href",
      "/eventos",
    )
  })
})
