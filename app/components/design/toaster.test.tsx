import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it } from "vitest"
import { toasterCopy } from "~/copy/layout"
import { act, render, screen, waitFor } from "~/test/test-utils"
import { Toaster } from "./toaster"

afterEach(() => {
  act(() => {
    toast.dismiss()
  })
})

describe("Toaster", () => {
  it("shows a message sent from anywhere, in a live region", async () => {
    render(<Toaster />)

    act(() => {
      toast.success("Candidatura enviada")
    })

    expect(await screen.findByText("Candidatura enviada")).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: /Notifications/ }),
    ).toBeInTheDocument()
  })

  it("draws an error apart and lets it be closed", async () => {
    const user = userEvent.setup()
    render(<Toaster />)

    act(() => {
      toast.error("Não deu para salvar. Tente de novo.", { closeButton: true })
    })

    const message = await screen.findByText(
      "Não deu para salvar. Tente de novo.",
    )
    expect(message.closest("[data-sonner-toast]")).toHaveClass("border-danger")

    await user.click(
      screen.getByRole("button", { name: toasterCopy.closeLabel }),
    )
    await waitFor(() =>
      expect(
        screen.queryByText("Não deu para salvar. Tente de novo."),
      ).not.toBeInTheDocument(),
    )
  })

  it("keeps the caller's toast options next to its own", async () => {
    render(<Toaster toastOptions={{ closeButton: true }} />)

    act(() => {
      toast("Rascunho salvo")
    })

    await screen.findByText("Rascunho salvo")
    expect(
      screen.getByRole("button", { name: toasterCopy.closeLabel }),
    ).toBeInTheDocument()
  })
})
