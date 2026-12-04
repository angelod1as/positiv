import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import RegistrationErrorPage, { loader } from "./registration-error-page"

type PageProps = Parameters<typeof RegistrationErrorPage>[0]

const systemCopy = { copy: fallbackSystemCopy(authSystemCopyPage), live: null }

const renderPage = (loaded = systemCopy) =>
  render(
    <MemoryRouter>
      <RegistrationErrorPage
        {...({ loaderData: { systemCopy: loaded } } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("the registration error page's loader", () => {
  it("gives the page its texts", async () => {
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    const request = new Request("http://localhost/registrar/erro")

    await expect(
      loader({ request } as Parameters<typeof loader>[0]),
    ).resolves.toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(authSystemCopyPage, request)
  })
})

describe("RegistrationErrorPage", () => {
  it("names the error code from the code text", () => {
    renderPage()

    expect(screen.getByText("ERR-001")).toBeVisible()
  })

  it("explains the error with the text published in the Studio", () => {
    renderPage({
      copy: {
        ...systemCopy.copy,
        registrationError: { format: "plain", text: "Fale com a gente." },
      },
      live: null,
    })

    expect(screen.getByText("Fale com a gente.")).toBeVisible()
  })

  it("titles the card with the text published in the Studio", () => {
    renderPage({
      copy: { ...systemCopy.copy, registrationErrorTitle: { format: "plain", text: "Deu ruim" } },
      live: null,
    })

    expect(screen.getByText("Deu ruim")).toBeVisible()
  })
})
