import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const navigate = vi.fn()

vi.mock("~/business/auth/auth.server", () => ({
  getContext: vi.fn(),
  getUserContext: vi.fn(),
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
import { getUserContext } from "~/business/auth/auth.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import ChangePasswordPage, { loader } from "./change-password-page"

type PageProps = Parameters<typeof ChangePasswordPage>[0]

const systemCopy = { copy: fallbackSystemCopy(accountSystemCopyPage), live: null }

const renderPage = (loaded = systemCopy) =>
  render(
    <MemoryRouter initialEntries={["/conta/mudar-senha"]}>
      <ChangePasswordPage
        {...({ loaderData: { systemCopy: loaded } } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("the change password page's loader", () => {
  it("gives the page its texts", async () => {
    vi.mocked(getUserContext).mockResolvedValue(
      {} as Awaited<ReturnType<typeof getUserContext>>,
    )
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    const request = new Request("http://localhost/conta/mudar-senha")

    await expect(
      loader({ request, params: {} } as Parameters<typeof loader>[0]),
    ).resolves.toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(accountSystemCopyPage, request)
  })
})

const fill = async (
  user: ReturnType<typeof userEvent.setup>,
  { confirm = "segredo123" }: { confirm?: string } = {},
) => {
  await user.type(screen.getByLabelText("Nova senha"), "segredo123")
  await user.type(screen.getByLabelText("Confirmar senha"), confirm)
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Mudar senha" }))

const answers = (result: unknown, init?: ResponseInit) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(result, init) as Response)

describe("ChangePasswordPage", () => {
  beforeEach(() => {
    navigate.mockClear()
    vi.mocked(toast.success).mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("asks for the new password twice, on one screen", () => {
    renderPage()

    expect(screen.getByLabelText("Nova senha")).toHaveAttribute(
      "type",
      "password",
    )
    expect(screen.getByLabelText("Confirmar senha")).toHaveAttribute(
      "type",
      "password",
    )
    expect(screen.getByRole("button", { name: "Mudar senha" })).toBeVisible()
  })

  it("refuses an empty form without asking the server", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true })
    renderPage()

    await submit(user)

    expect(await screen.findAllByText("Campo obrigatório")).toHaveLength(2)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("refuses two passwords that differ without asking the server", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true })
    renderPage()

    await fill(user, { confirm: "outra-senha" })
    await submit(user)

    expect(await screen.findByText("As senhas não combinam")).toBeVisible()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("sends the new password to the change route", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true })
    renderPage()

    await fill(user)
    await submit(user)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/account/mudar-senha")
    expect(JSON.parse(String(init.body))).toEqual({
      password: "segredo123",
      confirm_password: "segredo123",
    })
  })

  it("returns to the account once the password changed", async () => {
    const user = userEvent.setup()
    answers({ ok: true })
    renderPage()

    await fill(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/conta"))
    expect(toast.success).toHaveBeenCalled()
  })

  it("titles the page with the text published in the Studio", () => {
    renderPage({
      copy: {
        ...systemCopy.copy,
        changePasswordTitle: { format: "plain", text: "Senha nova" },
      },
      live: null,
    })

    expect(screen.getByRole("heading", { level: 1, name: "Senha nova" })).toBeVisible()
  })

  it("introduces and confirms with the texts published in the Studio", async () => {
    const user = userEvent.setup()
    answers({ ok: true })
    renderPage({
      copy: {
        ...systemCopy.copy,
        changePasswordIntro: { format: "plain", text: "Escolha uma senha." },
        passwordChanged: { format: "plain", text: "Senha trocada." },
      },
      live: null,
    })

    expect(screen.getByText("Escolha uma senha.")).toBeVisible()
    await fill(user)
    await submit(user)

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Senha trocada.",
        expect.anything(),
      ),
    )
  })

  it("sends someone whose session expired back to the sign-in", async () => {
    const user = userEvent.setup()
    // What fetch does with a redirect: it follows it and hands back the page it
    // landed on. Read as JSON that would only say the change failed, when what
    // the person needs is to sign in again.
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      redirected: true,
      url: "http://localhost/entrar",
      json: async () => ({}),
    } as Response)
    renderPage()

    await fill(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/entrar"))
  })

  it("keeps what was typed when the server answers with something else", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const user = userEvent.setup()
    // A 500 comes back as an HTML error page, which json() rejects on.
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<html>erro</html>", {
        status: 500,
        headers: { "Content-Type": "text/html" },
      }),
    )
    renderPage()

    await fill(user)
    await submit(user)

    expect(
      await screen.findByText("Não foi possível salvar agora. Tente novamente."),
    ).toBeVisible()
    expect(screen.getByLabelText("Nova senha")).toHaveValue("segredo123")
    expect(navigate).not.toHaveBeenCalled()

    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining("[form-runtime]"),
      expect.anything(),
    )
  })

  it("says why the change was refused, and stays put", async () => {
    const user = userEvent.setup()
    answers(
      {
        ok: false,
        errors: [],
        message: "Será que essa não era a sua senha? Tente outra.",
      },
      { status: 422 },
    )
    renderPage()

    await fill(user)
    await submit(user)

    expect(
      await screen.findByText("Será que essa não era a sua senha? Tente outra."),
    ).toBeVisible()
    expect(navigate).not.toHaveBeenCalled()
  })
})
