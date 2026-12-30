import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Button } from "./button"
import { ConfirmDialog } from "./confirm-dialog"

function renderConfirm(onConfirm = vi.fn()) {
  render(
    <ConfirmDialog
      trigger={<Button variant="outlined">Cancelar candidatura</Button>}
      title="Cancelar a candidatura?"
      description="Você pode se candidatar de novo enquanto houver vagas."
      confirmLabel="Sim, cancelar"
      cancelLabel="Manter"
      onConfirm={onConfirm}
    />,
  )
  return onConfirm
}

describe("ConfirmDialog", () => {
  it("asks first, as an alert dialog, with the focus on the safe choice", async () => {
    const user = userEvent.setup()
    renderConfirm()

    await user.click(
      screen.getByRole("button", { name: "Cancelar candidatura" }),
    )

    const dialog = screen.getByRole("alertdialog", {
      name: "Cancelar a candidatura?",
    })
    expect(dialog).toHaveAccessibleDescription(
      "Você pode se candidatar de novo enquanto houver vagas.",
    )
    expect(screen.getByRole("button", { name: "Manter" })).toHaveFocus()
  })

  it("does nothing on the safe choice and acts on the confirm", async () => {
    const user = userEvent.setup()
    const onConfirm = renderConfirm()
    const trigger = screen.getByRole("button", { name: "Cancelar candidatura" })

    await user.click(trigger)
    await user.click(screen.getByRole("button", { name: "Manter" }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()

    await user.click(trigger)
    await user.click(screen.getByRole("button", { name: "Sim, cancelar" }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it("stays open on a click outside", async () => {
    // The page behind a modal takes no pointer, as in a browser.
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    renderConfirm()

    await user.click(
      screen.getByRole("button", { name: "Cancelar candidatura" }),
    )
    await user.click(document.body)

    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
  })
})
