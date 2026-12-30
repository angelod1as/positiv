import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const newDesign = vi.hoisted(() => ({ on: false }))

vi.mock("~/lib/hooks/use-new-design", () => ({
  useNewDesign: () => newDesign.on,
}))

const navigate = vi.fn()

vi.mock("~/business/auth/auth.server", () => ({
  getContext: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: { success: vi.fn() },
}))

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>()
  return { ...actual, useNavigate: () => navigate }
})

import { toast } from "sonner"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import ForgotPasswordPage, { loader } from "./forgot-password-page"

type PageProps = Parameters<typeof ForgotPasswordPage>[0]

const systemCopy = { copy: fallbackSystemCopy(authSystemCopyPage), live: null }

const renderPage = (loaded = systemCopy) =>
  render(
    <MemoryRouter initialEntries={["/entrar/esqueci"]}>
      <ForgotPasswordPage
        {...({ loaderData: { systemCopy: loaded } } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("the forgot password page's loader", () => {
  it("gives the page its texts", async () => {
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    const request = new Request("http://localhost/entrar/esqueci")

    await expect(
      loader({ request } as Parameters<typeof loader>[0]),
    ).resolves.toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(authSystemCopyPage, request)
  })
})

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Entrar" }))

const answers = (result: unknown, init?: ResponseInit) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(result, init) as Response)

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    navigate.mockClear()
    vi.mocked(toast.success).mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("asks for an e-mail and nothing else", () => {
    renderPage()

    expect(screen.getByLabelText("E-mail")).toBeVisible()
    expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible()
  })

  it("refuses an empty form without asking the server", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true })
    renderPage()

    await submit(user)

    expect(await screen.findByText("Campo obrigatório")).toBeVisible()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("sends the address to the reset route", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true })
    renderPage()

    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
    await submit(user)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/auth/esqueci-senha")
    expect(JSON.parse(String(init.body))).toEqual({
      email: "pessoa@exemplo.com",
    })
  })

  it("says a link is on its way and returns to the login", async () => {
    const user = userEvent.setup()
    answers({ ok: true })
    renderPage()

    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/entrar"))
    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("link"),
      expect.anything(),
    )
  })

  it("titles the card with the text published in the Studio", () => {
    renderPage({
      copy: { ...systemCopy.copy, forgotTitle: { format: "plain", text: "Senha nova" } },
      live: null,
    })

    expect(screen.getByText("Senha nova")).toBeVisible()
  })

  it("introduces and confirms with the texts published in the Studio", async () => {
    const user = userEvent.setup()
    answers({ ok: true })
    renderPage({
      copy: {
        ...systemCopy.copy,
        forgotIntro: { format: "plain", text: "Esqueceu? Acontece." },
        forgotSent: { format: "plain", text: "Olhe seu e-mail." },
      },
      live: null,
    })

    expect(screen.getByText("Esqueceu? Acontece.")).toBeVisible()
    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
    await submit(user)

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Olhe seu e-mail.",
        expect.anything(),
      ),
    )
  })

  it("says the request was refused, and stays put", async () => {
    const user = userEvent.setup()
    answers(
      { ok: false, errors: [], message: "Não foi possível enviar" },
      { status: 422 },
    )
    renderPage()

    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
    await submit(user)

    expect(await screen.findByText("Não foi possível enviar")).toBeVisible()
    expect(navigate).not.toHaveBeenCalled()
  })
})

describe("ForgotPasswordPage under the new design", () => {
  beforeEach(() => {
    newDesign.on = true
  })

  afterEach(() => {
    newDesign.on = false
  })

  it("titles the screen and draws the field of the new design", () => {
    renderPage()

    expect(screen.getByRole("heading", { level: 1 })).toBeVisible()
    expect(screen.getByLabelText("E-mail")).toHaveClass("rounded-field")
  })

  it("keeps the way back to signing in in sight", () => {
    renderPage()

    expect(screen.getByRole("link", { name: /entr/i })).toHaveAttribute(
      "href",
      "/entrar",
    )
  })
})
