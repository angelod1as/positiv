import userEvent from "@testing-library/user-event"
import { renderToStaticMarkup } from "react-dom/server"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import { ageGateCopy } from "~/copy/layout"
import { render, screen, waitFor } from "~/test/test-utils"
import { AgeGate } from "./age-gate"

type Props = Partial<Parameters<typeof AgeGate>[0]>

function gate(props: Props = {}) {
  return (
    <AgeGate
      signedIn={false}
      confirmed={false}
      copy={null}
      {...props}
    />
  )
}

function routerAt(path: string, props: Props = {}, onAnswer = vi.fn()) {
  return createMemoryRouter(
    [
      { path: "*", element: gate(props) },
      {
        path: "/api/maior-de-18",
        action: async ({ request }) => {
          onAnswer(Object.fromEntries(await request.formData()))
          return null
        },
      },
    ],
    { initialEntries: [path] },
  )
}

function renderAt(path: string, props: Props = {}, onAnswer = vi.fn()) {
  return render(<RouterProvider router={routerAt(path, props, onAnswer)} />)
}

const { ageGateTitle, ageGateQuestion } = sharedSystemCopyPage.fallback

describe("AgeGate", () => {
  it("asks a visitor whether they are 18 or older, over the page", () => {
    renderAt("/")

    const dialog = screen.getByRole("alertdialog", { name: ageGateTitle })
    expect(dialog).toHaveAccessibleDescription(ageGateQuestion)
    expect(screen.getByRole("button", { name: ageGateCopy.yes })).toBeInTheDocument()
  })

  it("sends whoever answers no out of the site, without telling it where from", () => {
    renderAt("/")

    const no = screen.getByRole("link", { name: ageGateCopy.no })
    expect(no).toHaveAttribute("href", "https://www.google.com")
    expect(no).toHaveAttribute("rel", "noreferrer")
  })

  it("is in the server's first response, so the page never shows without it", () => {
    const html = renderToStaticMarkup(
      <RouterProvider router={routerAt("/sobre")} />,
    )

    expect(html).toContain(ageGateTitle)
    expect(html).toContain(ageGateQuestion)
    expect(html).toContain('role="alertdialog"')
  })

  it("posts the yes with the page to come back to, and steps aside", async () => {
    const onAnswer = vi.fn()
    renderAt("/sobre?x=1", {}, onAnswer)

    await userEvent.click(screen.getByRole("button", { name: ageGateCopy.yes }))

    await waitFor(() =>
      expect(onAnswer).toHaveBeenCalledWith({ redirectTo: "/sobre?x=1" }),
    )
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("cannot be dismissed with Escape", async () => {
    renderAt("/")

    await userEvent.keyboard("{Escape}")

    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
  })

  it("shows the published texts it is given", () => {
    const copy = fallbackSystemCopy(sharedSystemCopyPage)
    renderAt("/", {
      copy: {
        copy: {
          ...copy,
          ageGateTitle: { format: "plain", text: "Só para adultes" },
        },
        live: null,
      },
    })

    expect(
      screen.getByRole("alertdialog", { name: "Só para adultes" }),
    ).toBeInTheDocument()
  })

  it.each([
    ["someone signed in", { signedIn: true }],
    ["a visitor who already answered yes", { confirmed: true }],
  ])("leaves %s alone", (_, props) => {
    renderAt("/", props)

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it.each([
    "/admin",
    "/admin/eventos",
    "/newsletter/unsubscribe",
    "/newsletter/unsubscribe/",
    "/emails",
    "/emails/",
  ])("stays off %s", (path) => {
    renderAt(path)

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it.each(["/", "/entrar", "/feedback", "/codigo-de-conduta", "/administracao"])(
    "covers the public page %s",
    (path) => {
      renderAt(path)

      expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    },
  )
})
