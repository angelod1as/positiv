import { render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import AccountReadyPage, { loader, meta } from "./account-ready-page"

type PageProps = Parameters<typeof AccountReadyPage>[0]

const systemCopy = { copy: fallbackSystemCopy(accountSystemCopyPage), live: null }

const renderPage = (loaded = systemCopy) => {
  const router = createMemoryRouter(
    [
      {
        path: "/conta/tudo-pronto",
        element: (
          <AccountReadyPage
            {...({ loaderData: { systemCopy: loaded } } as PageProps)}
          />
        ),
      },
      { path: "/dashboard", element: <div>Dashboard</div> },
    ],
    { initialEntries: ["/conta/tudo-pronto"] },
  )

  return render(<RouterProvider router={router} />)
}

describe("Account ready page", () => {
  it("tells the person the account is ready", () => {
    renderPage()
    expect(
      screen.getByRole("heading", { name: "Sua conta está pronta! 🎉" }),
    ).toBeInTheDocument()
  })

  it("says an account is not a spot at a party", () => {
    renderPage()
    expect(
      screen.getByText(
        /ter conta na Positiv não é o mesmo que estar em uma festa/,
      ),
    ).toBeInTheDocument()
  })

  it("explains that each event has its own application", () => {
    renderPage()
    expect(
      screen.getByText(
        "Cada evento tem candidatura própria. Para ir a um evento, você precisa se candidatar a ele — e a candidatura vale só para aquele evento.",
      ),
    ).toBeInTheDocument()
  })

  it("explains that registration is followed by selection", () => {
    renderPage()
    expect(
      screen.getByText(
        /a organização seleciona quem vai e entra em contato via Whatsapp/,
      ),
    ).toBeInTheDocument()
  })

  it("reads its texts for the page", async () => {
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    const request = new Request("http://localhost/conta/tudo-pronto")

    await expect(
      loader({ request } as Parameters<typeof loader>[0]),
    ).resolves.toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(accountSystemCopyPage, request)
  })

  it("explains with the text published in the Studio", () => {
    renderPage({
      copy: {
        ...systemCopy.copy,
        accountReady: { format: "plain", text: "Agora escolha um evento." },
      },
      live: null,
    })

    expect(screen.getByText("Agora escolha um evento.")).toBeInTheDocument()
  })

  it("titles the page with the text published in the Studio", () => {
    renderPage({
      copy: { ...systemCopy.copy, readyTitle: { format: "plain", text: "Prontinho!" } },
      live: null,
    })

    expect(screen.getByRole("heading", { name: "Prontinho!" })).toBeInTheDocument()
  })

  it("links to the dashboard", () => {
    renderPage()
    expect(
      screen.getByRole("link", { name: "Ver eventos da Positiv" }),
    ).toHaveAttribute("href", "/dashboard")
  })

  it("sets the page title", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const titleMeta = meta({} as any).find((m) => "title" in m)
    expect(titleMeta).toEqual({ title: "Tudo pronto | Positiv Party" })
  })

  it("sends onboarding_finished when it opens", () => {
    const umamiTrack = vi.fn()
    window.umami = { track: umamiTrack }

    renderPage()

    expect(umamiTrack).toHaveBeenCalledWith("onboarding_finished", undefined)
    expect(umamiTrack).toHaveBeenCalledTimes(1)
  })

  afterEach(() => {
    delete window.umami
  })
})
