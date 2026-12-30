import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const newDesign = vi.hoisted(() => ({ on: false }))

vi.mock("~/lib/hooks/use-new-design", () => ({
  useNewDesign: () => newDesign.on,
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import ConfirmEmailMessagePage, { loader } from "./confirm-email-message-page"

type PageProps = Parameters<typeof ConfirmEmailMessagePage>[0]

const systemCopy = { copy: fallbackSystemCopy(authSystemCopyPage), live: null }

const renderPage = (loaded = systemCopy) =>
  render(
    <MemoryRouter>
      <ConfirmEmailMessagePage
        {...({ loaderData: { systemCopy: loaded } } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("the confirm e-mail page's loader", () => {
  it("gives the page its texts", async () => {
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    const request = new Request("http://localhost/registrar/confirmar-email")

    await expect(
      loader({ request } as Parameters<typeof loader>[0]),
    ).resolves.toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(authSystemCopyPage, request)
  })
})

describe("ConfirmEmailMessagePage", () => {
  it("shows the code texts, with the way to a new link", () => {
    renderPage()

    expect(screen.getByText(/Clique no link na mensagem/)).toBeVisible()
    expect(screen.getByText(/caixa de Spam/)).toBeVisible()
    expect(
      screen.getByRole("link", { name: /esqueci minha senha/ }),
    ).toHaveAttribute("href", "/entrar/esqueci")
  })

  it("shows the texts published in the Studio", () => {
    renderPage({
      copy: {
        ...systemCopy.copy,
        confirmInstruction: { format: "plain", text: "Abra o e-mail." },
        confirmSpam: { format: "plain", text: "Veja o spam." },
        confirmRetry: { format: "markdown", text: "Ou **tente de novo**." },
      },
      live: null,
    })

    expect(screen.getByText("Abra o e-mail.")).toBeVisible()
    expect(screen.getByText("Veja o spam.")).toBeVisible()
    expect(screen.getByText("tente de novo")).toBeVisible()
  })

  it("titles the card with the text published in the Studio", () => {
    renderPage({
      copy: { ...systemCopy.copy, confirmTitle: { format: "plain", text: "Falta confirmar" } },
      live: null,
    })

    expect(screen.getByText("Falta confirmar")).toBeVisible()
  })
})

describe("ConfirmEmailMessagePage under the new design", () => {
  beforeEach(() => {
    newDesign.on = true
  })

  afterEach(() => {
    newDesign.on = false
  })

  it("titles the screen and keeps every text and the way home", () => {
    renderPage()

    expect(screen.getByRole("heading", { level: 1 })).toBeVisible()
    expect(screen.getByText(/Clique no link na mensagem/)).toBeVisible()
    expect(screen.getByText(/caixa de Spam/)).toBeVisible()
    expect(
      screen.getByRole("link", { name: /esqueci minha senha/ }),
    ).toHaveAttribute("href", "/entrar/esqueci")
    expect(screen.getByRole("link", { name: "Voltar para a home" })).toHaveAttribute(
      "href",
      "/",
    )
  })
})
