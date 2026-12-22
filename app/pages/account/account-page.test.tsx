import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/auth/auth.server", () => ({
  getContext: vi.fn(),
  getUserContext: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock("~/business/profile/likert-answers.server", () => ({
  showsLikertEntryPoints: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { getUserContext } from "~/business/auth/auth.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { showsLikertEntryPoints } from "~/business/profile/likert-answers.server"
import AccountPage, { loader } from "./account-page"

type PageProps = Parameters<typeof AccountPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const currentProfile = {
  id: "profile-1",
  permissions: [],
  basic_data_filled: true,
}

const systemCopy = { copy: fallbackSystemCopy(accountSystemCopyPage), live: null }

const renderPage = (
  data: Omit<PageProps["loaderData"], "systemCopy">,
  loaded = systemCopy,
) => {
  const loaderData = { ...data, systemCopy: loaded }
  const router = createMemoryRouter(
    [
      {
        path: "/conta",
        element: <AccountPage {...({ loaderData } as PageProps)} />,
        action: () => null,
      },
    ],
    { initialEntries: ["/conta"] },
  )
  return render(<RouterProvider router={router} />)
}

describe("AccountPage loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getUserContext).mockResolvedValue({
      currentProfile,
    } as unknown as Awaited<ReturnType<typeof getUserContext>>)
    vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
  })

  it.each([true, false])(
    "says whether the Likert scale is linked from the account (%s)",
    async (shown) => {
      vi.mocked(showsLikertEntryPoints).mockResolvedValue(shown)

      const request = new Request("http://localhost/conta")
      const result = await loader({
        request,
        params: {},
      } as unknown as LoaderArgs)

      expect(result).toEqual({
        basic_data_filled: true,
        likert: shown,
        systemCopy,
      })
      expect(loadSystemCopy).toHaveBeenCalledWith(accountSystemCopyPage, request)
    },
  )
})

describe("AccountPage", () => {
  it("explains how to delete the account with the text published in the Studio", async () => {
    const user = userEvent.setup()
    renderPage({ basic_data_filled: true, likert: false }, {
      copy: {
        ...systemCopy.copy,
        deleteAccountBody: { format: "plain", text: "Escreva para a gente." },
      },
      live: null,
    })

    await user.click(screen.getByRole("button", { name: "Apagar conta" }))

    expect(await screen.findByText("Escreva para a gente.")).toBeVisible()
  })

  it("titles the page and the delete dialog with the texts published in the Studio", async () => {
    const user = userEvent.setup()
    renderPage({ basic_data_filled: true, likert: false }, {
      copy: {
        ...systemCopy.copy,
        accountTitle: { format: "plain", text: "Sua conta" },
        deleteAccountTitle: { format: "plain", text: "Quer mesmo sair?" },
      },
      live: null,
    })

    expect(screen.getByRole("heading", { level: 1, name: "Sua conta" })).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Apagar conta" }))
    expect(await screen.findByRole("heading", { name: "Quer mesmo sair?" })).toBeVisible()
  })

  it("offers the e-mail to write to, as a link, in the delete dialog", async () => {
    const user = userEvent.setup()
    renderPage({ basic_data_filled: true, likert: false })

    await user.click(screen.getByRole("button", { name: "Apagar conta" }))

    expect(
      await screen.findByRole("link", { name: "contato@positivparty.com" }),
    ).toHaveAttribute("href", "mailto:contato@positivparty.com")
  })

  it("links to Seus e-mails", () => {
    renderPage({ basic_data_filled: true, likert: false })

    expect(screen.getByRole("link", { name: "Seus e-mails" })).toHaveAttribute(
      "href",
      "/emails",
    )
  })

  it("links to the Likert scale once it is required", () => {
    renderPage({ basic_data_filled: true, likert: true })

    expect(
      screen.getByRole("link", { name: "Escala de Likert" }),
    ).toHaveAttribute("href", "/dashboard/minhas-festas")
  })

  it("leaves the link out while the scale is hidden", () => {
    renderPage({ basic_data_filled: true, likert: false })

    expect(screen.queryByRole("link", { name: "Escala de Likert" })).toBeNull()
  })

  // The Likert draft outlives the tab, so the next person at a shared
  // computer must not find someone else's answers left behind.
  it("clears the Likert drafts kept in this browser on sign-out", async () => {
    const user = userEvent.setup()
    localStorage.setItem("form-runtime:likert:profile-1:abc", "{}")
    localStorage.setItem("likert-order:profile-1:abc", "[]")
    localStorage.setItem("outra-coisa", "fica")
    renderPage({ basic_data_filled: true, likert: false })

    await user.click(screen.getByRole("button", { name: "Deslogar conta" }))

    expect(localStorage.getItem("form-runtime:likert:profile-1:abc")).toBeNull()
    expect(localStorage.getItem("likert-order:profile-1:abc")).toBeNull()
    expect(localStorage.getItem("outra-coisa")).toBe("fica")
  })
})
