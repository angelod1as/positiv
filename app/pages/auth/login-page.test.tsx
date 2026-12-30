import type { SupabaseClient } from "@supabase/supabase-js"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const newDesign = vi.hoisted(() => ({ on: false }))

vi.mock("~/lib/hooks/use-new-design", () => ({
  useNewDesign: () => newDesign.on,
}))
import type { Database } from "~/types/database/database.types"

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

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>(
    "react-router",
  )
  return {
    ...actual,
    useNavigate: () => navigate,
    redirect: vi.fn((path: string, options?: { headers: Headers }) => {
      const headers = new Headers(options?.headers)
      headers.set("Location", path)
      const response = new Response(null, {
        status: 302,
        headers,
      })
      throw response
    }),
  }
})

import { redirect } from "react-router"
import { toast } from "sonner"
import * as authServer from "~/business/auth/auth.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"
import type { Route } from "./+types/login-page"
import LoginPage, { loader } from "./login-page"

type PageProps = Parameters<typeof LoginPage>[0]

const systemCopy = { copy: fallbackSystemCopy(authSystemCopyPage), live: null }

const renderPage = (entry = "/entrar", loaded = systemCopy) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <LoginPage {...({ loaderData: { systemCopy: loaded } } as PageProps)} />
    </MemoryRouter>,
  )

const answer = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
  await user.type(screen.getByLabelText("Senha"), "segredo123")
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Entrar" }))

const answers = (result: unknown, init?: ResponseInit) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(result, init) as Response)

describe("Login Page Loader", () => {
  const mockRequest = new Request("http://localhost:3000/entrar")
  const mockParams = {} as Route.LoaderArgs["params"]
  const mockSupabaseHeaders = new Headers()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("gives a visitor who is not logged in the page's texts", async () => {
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
    vi.mocked(authServer.getContext).mockResolvedValue({
      currentUser: null,
      currentProfile: null,
      supabase: {} as SupabaseClient<Database>,
      supabaseHeaders: mockSupabaseHeaders,
      host: "localhost:3000",
      isProdInDev: false,
    })

    const result = await loader({
      request: mockRequest,
      url: new URL(mockRequest.url),
      pattern: "/entrar",
      params: mockParams,
      context: {},
    })

    expect(result).toEqual({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(authSystemCopyPage, mockRequest)
  })

  it("should redirect regular user to /dashboard when already logged in", async () => {
    vi.mocked(authServer.getContext).mockResolvedValue({
      currentUser: { id: "user-123", email: "user@test.com" },
      currentProfile: {
        id: "profile-123",
        email: "user@test.com",
        full_name: "Regular User",
        basic_data_filled: true,
        social_name: null,
        pronouns: null,
        rg: null,
        cpf: null,
        phone: null,
        date_of_birth: null,
        gender: null,
        orientation: null,
        race_color: null,
        where_lives: null,
        how_came_to_us: null,
        rg_issuer: null,
        created_at: "2024-01-01T00:00:00Z",
      },
      supabase: {} as SupabaseClient<Database>,
      supabaseHeaders: mockSupabaseHeaders,
      host: "localhost:3000",
      isProdInDev: false,
    })

    await expect(
      loader({
        request: mockRequest,
        url: new URL(mockRequest.url),
        pattern: "/entrar",
        params: mockParams,
        context: {},
      }),
    ).rejects.toThrow()

    expect(redirect).toHaveBeenCalledWith("/dashboard", {
      headers: mockSupabaseHeaders,
    })
  })

  it("should redirect admin user to /admin when already logged in", async () => {
    vi.mocked(authServer.getContext).mockResolvedValue({
      currentUser: { id: "admin-123", email: "admin@test.com" },
      currentProfile: {
        id: "admin-profile-123",
        email: "admin@test.com",
        full_name: "Admin User",
        basic_data_filled: true,
        roles: ["admin"],
        permissions: ["admin.panel", "events.apply_direct"],
        social_name: null,
        pronouns: null,
        rg: null,
        cpf: null,
        phone: null,
        date_of_birth: null,
        gender: null,
        orientation: null,
        race_color: null,
        where_lives: null,
        how_came_to_us: null,
        rg_issuer: null,
        created_at: "2024-01-01T00:00:00Z",
      },
      supabase: {} as SupabaseClient<Database>,
      supabaseHeaders: mockSupabaseHeaders,
      host: "localhost:3000",
      isProdInDev: false,
    })

    await expect(
      loader({
        request: mockRequest,
        url: new URL(mockRequest.url),
        pattern: "/entrar",
        params: mockParams,
        context: {},
      }),
    ).rejects.toThrow()

    expect(redirect).toHaveBeenCalledWith("/admin", {
      headers: mockSupabaseHeaders,
    })
  })

  it("should redirect a staff to /dashboard when already logged in", async () => {
    vi.mocked(authServer.getContext).mockResolvedValue({
      currentUser: { id: "staff-123", email: "staff@test.com" },
      currentProfile: {
        id: "staff-profile-123",
        email: "staff@test.com",
        full_name: "Staff User",
        basic_data_filled: true,
        roles: ["staff"],
        permissions: ["events.apply_direct"],
        social_name: null,
        pronouns: null,
        rg: null,
        cpf: null,
        phone: null,
        date_of_birth: null,
        gender: null,
        orientation: null,
        race_color: null,
        where_lives: null,
        how_came_to_us: null,
        rg_issuer: null,
        created_at: "2024-01-01T00:00:00Z",
      },
      supabase: {} as SupabaseClient<Database>,
      supabaseHeaders: mockSupabaseHeaders,
      host: "localhost:3000",
      isProdInDev: false,
    })

    await expect(
      loader({
        request: mockRequest,
        url: new URL(mockRequest.url),
        pattern: "/entrar",
        params: mockParams,
        context: {},
      }),
    ).rejects.toThrow()

    expect(redirect).toHaveBeenCalledWith("/dashboard", {
      headers: mockSupabaseHeaders,
    })
  })

  it("should redirect user with null profile to /dashboard when logged in", async () => {
    vi.mocked(authServer.getContext).mockResolvedValue({
      currentUser: { id: "user-123", email: "user@test.com" },
      currentProfile: null,
      supabase: {} as SupabaseClient<Database>,
      supabaseHeaders: mockSupabaseHeaders,
      host: "localhost:3000",
      isProdInDev: false,
    })

    await expect(
      loader({
        request: mockRequest,
        url: new URL(mockRequest.url),
        pattern: "/entrar",
        params: mockParams,
        context: {},
      }),
    ).rejects.toThrow()

    expect(redirect).toHaveBeenCalledWith("/dashboard", {
      headers: mockSupabaseHeaders,
    })
  })
})

describe("Login Page Component", () => {
  beforeEach(() => {
    navigate.mockClear()
    vi.mocked(toast.success).mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("asks for an e-mail and a password on one screen", () => {
    renderPage()

    expect(screen.getByLabelText("E-mail")).toBeVisible()
    expect(screen.getByLabelText("Senha")).toBeVisible()
    expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible()
  })

  it("introduces the form with the text published in the Studio", () => {
    renderPage("/entrar", {
      copy: {
        ...systemCopy.copy,
        loginIntro: { format: "plain", text: "Entre com o e-mail de sempre." },
      },
      live: null,
    })

    expect(screen.getByText("Entre com o e-mail de sempre.")).toBeVisible()
  })

  it("titles the card with the text published in the Studio", () => {
    renderPage("/entrar", {
      copy: { ...systemCopy.copy, loginTitle: { format: "plain", text: "Bora entrar" } },
      live: null,
    })

    expect(screen.getByText("Bora entrar")).toBeVisible()
  })

  it("welcomes with the text published in the Studio", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/dashboard", measured: true })
    renderPage("/entrar", {
      copy: {
        ...systemCopy.copy,
        welcomeTitle: { format: "plain", text: "Oi de novo!" },
        welcomeBody: { format: "plain", text: "Que bom te ver." },
      },
      live: null,
    })

    await answer(user)
    await submit(user)

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Oi de novo!",
        expect.objectContaining({ description: "Que bom te ver." }),
      ),
    )
  })

  it("masks the password", () => {
    renderPage()

    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password")
  })

  it("shows the way to the account someone does not have yet", () => {
    renderPage()

    expect(screen.getByRole("link", { name: /Criar conta/i })).toHaveAttribute(
      "href",
      "/registrar",
    )
    expect(
      screen.getByRole("link", { name: /Esqueci minha senha/i }),
    ).toHaveAttribute("href", "/entrar/esqueci")
  })

  it("refuses an empty form without asking the server", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true, redirectTo: "/dashboard", measured: true })
    renderPage()

    await submit(user)

    expect(await screen.findAllByText("Campo obrigatório")).toHaveLength(2)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("sends the answers to the sign-in", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true, redirectTo: "/dashboard", measured: true })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/auth/login")
    expect(JSON.parse(String(init.body))).toEqual({
      email: "pessoa@exemplo.com",
      password: "segredo123",
    })
  })

  it("sends the redirect target it was opened with", async () => {
    const user = userEvent.setup()
    const fetch = answers({ ok: true, redirectTo: "/convite/abc", measured: true })
    renderPage("/entrar?redirect_to=%2Fconvite%2Fabc")

    await answer(user)
    await submit(user)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    const [, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toMatchObject({
      redirectTo: "/convite/abc",
    })
  })

  it("goes where the sign-in says, with a welcome", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/admin", measured: false })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin"))
    expect(toast.success).toHaveBeenCalledWith(
      "Bem vinde!",
      expect.objectContaining({
        description: expect.stringContaining("desenvolvimento"),
      }),
    )
  })

  it("says the credentials were refused, and stays put", async () => {
    const user = userEvent.setup()
    answers(
      { ok: false, errors: [], message: "Credenciais inválidas" },
      { status: 422 },
    )
    renderPage()

    await answer(user)
    await submit(user)

    expect(await screen.findByText("Credenciais inválidas")).toBeVisible()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("leaves the answers on screen for a second attempt", async () => {
    const user = userEvent.setup()
    answers(
      { ok: false, errors: [], message: "Credenciais inválidas" },
      { status: 422 },
    )
    renderPage()

    await answer(user)
    await submit(user)

    await screen.findByText("Credenciais inválidas")
    expect(screen.getByLabelText("E-mail")).toHaveValue("pessoa@exemplo.com")
    expect(screen.getByLabelText("Senha")).toHaveValue("segredo123")
  })
})

describe("Login Page analytics", () => {
  const umamiTrack = vi.fn()

  beforeEach(() => {
    navigate.mockClear()
    umamiTrack.mockClear()
    window.umami = { track: umamiTrack }
  })

  afterEach(() => {
    delete window.umami
    Reflect.deleteProperty(window, UMAMI_UNMEASURED)
    vi.restoreAllMocks()
  })

  it("reports a login once the sign-in lets the person in, and nothing about who", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/dashboard", measured: true })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"))
    expect(umamiTrack).toHaveBeenCalledWith("login_completed", undefined)
  })

  // The team is never measured, and this event leaves before the page knows
  // who signed in.
  it("reports no login for a team member", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/admin", measured: false })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin"))
    expect(umamiTrack).not.toHaveBeenCalled()
  })

  // The navigation that follows can report a pageview before the root's
  // effect runs, so the page silences Umami itself before it navigates.
  it("silences Umami before a team member navigates away", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/convite/abc", measured: false })
    let flagAtNavigate: unknown
    navigate.mockImplementationOnce(() => {
      flagAtNavigate = (window as unknown as Record<string, unknown>)[
        UMAMI_UNMEASURED
      ]
    })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/convite/abc"))
    expect(flagAtNavigate).toBe(true)
  })

  it("reports nothing when the sign-in refuses", async () => {
    const user = userEvent.setup()
    const fetch = answers(
      { ok: false, errors: [], message: "E-mail ou senha incorretos" },
      { status: 422 },
    )
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await screen.findByText("E-mail ou senha incorretos")
    expect(umamiTrack).not.toHaveBeenCalled()
  })

  it("reports a click on the sign-up link", async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole("link", { name: "Criar conta" }))

    expect(umamiTrack).toHaveBeenCalledWith("auth_link_clicked", {
      action: "signup",
      area: "login_page",
    })
  })

  it("reports nothing for a click beside the sign-up link", async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(
      screen.getByRole("link", { name: "Criar conta" }).parentElement as HTMLElement,
    )

    expect(umamiTrack).not.toHaveBeenCalled()
  })
})

describe("LoginPage under the new design", () => {
  beforeEach(() => {
    newDesign.on = true
  })

  afterEach(() => {
    newDesign.on = false
  })

  it("titles the screen and draws the fields of the new design", () => {
    renderPage()

    expect(screen.getByRole("heading", { level: 1 })).toBeVisible()
    expect(screen.getByLabelText("E-mail")).toHaveClass("rounded-field")
    expect(screen.getByLabelText("Senha")).toHaveClass("rounded-field")
  })

  it("keeps the ways to sign up and to a new password in sight", () => {
    renderPage()

    expect(screen.getByRole("link", { name: /cadastr|criar/i })).toBeVisible()
    expect(
      screen.getByRole("link", { name: /esqueci/i }),
    ).toHaveAttribute("href", "/entrar/esqueci")
  })

  it("signs in the same way", async () => {
    const user = userEvent.setup()
    answers({ ok: true, redirectTo: "/minha-area", measured: true })
    renderPage()

    await answer(user)
    await submit(user)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/minha-area"))
  })
})
