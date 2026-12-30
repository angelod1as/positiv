import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Tabs } from "./tabs"

const tabs = [
  { value: "proximos", label: "Próximos", content: <p>Festa de verão</p> },
  { value: "passados", label: "Passados", content: <p>Festa de inverno</p> },
  { value: "rascunhos", label: "Rascunhos", content: <p>Nada</p>, disabled: true },
]

describe("Tabs", () => {
  it("names the list and shows the first tab's panel", () => {
    render(<Tabs label="Eventos" tabs={tabs} />)

    expect(screen.getByRole("tablist", { name: "Eventos" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Próximos" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(
      screen.getByRole("tabpanel", { name: "Próximos" }),
    ).toHaveTextContent("Festa de verão")
  })

  it("moves with the arrow keys, past a disabled tab", async () => {
    const user = userEvent.setup()
    render(<Tabs label="Eventos" tabs={tabs} />)

    await user.tab()
    await user.keyboard("{ArrowRight}")

    expect(screen.getByRole("tab", { name: "Passados" })).toHaveFocus()
    expect(
      screen.getByRole("tabpanel", { name: "Passados" }),
    ).toHaveTextContent("Festa de inverno")

    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("tab", { name: "Próximos" })).toHaveFocus()
  })

  it("starts on the first tab that can be chosen", () => {
    render(<Tabs label="Eventos" tabs={[tabs[2], tabs[1]]} />)

    expect(screen.getByRole("tab", { name: "Passados" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  })
})
