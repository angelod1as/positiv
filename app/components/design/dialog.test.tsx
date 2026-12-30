import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { dialogCopy } from "~/copy/layout"
import { render, screen } from "~/test/test-utils"
import { Dialog, DialogContent, DialogTrigger } from "./dialog"

function renderDialog() {
  return render(
    <Dialog>
      <DialogTrigger>Ver regras</DialogTrigger>
      <DialogContent title="Regras da festa" description="Leia antes de ir">
        <p>Consentimento sempre.</p>
      </DialogContent>
    </Dialog>,
  )
}

describe("Dialog", () => {
  it("opens with its title and description and holds the focus inside", async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole("button", { name: "Ver regras" }))

    const dialog = screen.getByRole("dialog", { name: "Regras da festa" })
    expect(dialog).toHaveAccessibleDescription("Leia antes de ir")
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it("closes on Escape and gives the focus back to its trigger", async () => {
    const user = userEvent.setup()
    renderDialog()

    const trigger = screen.getByRole("button", { name: "Ver regras" })
    await user.click(trigger)
    await user.keyboard("{Escape}")

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it("closes from its close button", async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole("button", { name: "Ver regras" }))
    await user.click(screen.getByRole("button", { name: dialogCopy.close }))

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("closes on a click outside", async () => {
    // The page behind a modal takes no pointer, as in a browser.
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    renderDialog()

    await user.click(screen.getByRole("button", { name: "Ver regras" }))
    await user.click(document.body)

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
