import { fireEvent, render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { NewDesignContext } from "~/lib/hooks/new-design-context"
import { studioCopy } from "~/test/studio-copy"
import EventApplicationConfirmationPage, {
  meta,
} from "./event-application-confirmation-page"

const fallback = { copy: fallbackSystemCopy(dashboardSystemCopyPage), live: null }

const NewDesign = ({ children }: { children: ReactNode }) => (
  <NewDesignContext value>{children}</NewDesignContext>
)

const renderPage = (
  systemCopy: unknown = fallback,
  { newDesign = false }: { newDesign?: boolean } = {},
) => {
  const router = createMemoryRouter(
    [
      {
        path: "/dashboard/:id/candidatura-enviada",
        element: (
          <EventApplicationConfirmationPage
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            {...({ loaderData: { systemCopy } } as any)}
          />
        ),
      },
      { path: "/dashboard", element: <div>Dashboard</div> },
    ],
    { initialEntries: ["/dashboard/an-event-id/candidatura-enviada"] },
  )

  return render(<RouterProvider router={router} />, {
    wrapper: newDesign ? NewDesign : undefined,
  })
}

const prefersReducedMotion = (reduce: boolean) =>
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query === "(prefers-reduced-motion: reduce)",
        media: query,
      }) as MediaQueryList,
  )

// jsdom has no PointerEvent, so the move is a MouseEvent of that type.
const movePointer = (target: HTMLElement, clientX: number, clientY: number) =>
  fireEvent(
    target,
    new MouseEvent("pointermove", { bubbles: true, clientX, clientY }),
  )

describe("Event application confirmation page under the new design", () => {
  afterEach(() => {
    prefersReducedMotion(false)
  })

  // jsdom lays nothing out, so the moment is given a box to measure against.
  const moment = () => {
    const element = screen.getByTestId("confirmation-moment")
    element.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect
    return element
  }

  it("celebrates on the texture, the title whole in the HTML", () => {
    renderPage(fallback, { newDesign: true })

    expect(moment()).toContainElement(
      screen.getByRole("heading", { level: 1, name: "Candidatura enviada! 🎉" }),
    )
  })

  it("keeps every text from the Studio and the way back", () => {
    renderPage(
      { copy: studioCopy(dashboardSystemCopyPage), live: null },
      { newDesign: true },
    )

    for (const key of [
      "confirmationTitle",
      "confirmationReceived",
      "confirmationWarning",
      "confirmationEmail",
    ]) {
      expect(screen.getByText(`Studio: ${key}`)).toBeInTheDocument()
    }
    expect(
      screen.getByRole("link", { name: "Voltar para o painel" }),
    ).toHaveAttribute("href", "/dashboard")
  })

  it("moves the light where the pointer goes", () => {
    prefersReducedMotion(false)
    renderPage(fallback, { newDesign: true })
    const element = moment()

    movePointer(element, 100, 150)

    expect(element.style.getPropertyValue("--light-x")).toBe("25%")
    expect(element.style.getPropertyValue("--light-y")).toBe("75%")
  })

  it("keeps the light still for someone who asked for reduced motion", () => {
    prefersReducedMotion(true)
    renderPage(fallback, { newDesign: true })
    const element = moment()

    movePointer(element, 100, 150)

    expect(element.style.getPropertyValue("--light-x")).toBe("")
  })

  it("is not drawn without the key", () => {
    renderPage()

    expect(screen.queryByTestId("confirmation-moment")).not.toBeInTheDocument()
  })
})

describe("Event application confirmation page", () => {
  it("tells the person the application was received", () => {
    renderPage()
    expect(
      screen.getByRole("heading", { name: "Candidatura enviada! 🎉" }),
    ).toBeInTheDocument()
  })

  it("says a candidatura is not a spot at the event", () => {
    renderPage()
    expect(
      screen.getByText(/candidatura não garante uma vaga/),
    ).toBeInTheDocument()
  })

  it("explains that the organization selects and gets in touch", () => {
    renderPage()
    expect(
      screen.getByText(/a organização seleciona quem vai e entra em contato/),
    ).toBeInTheDocument()
  })

  it("says the event details are coming by email", () => {
    renderPage()
    expect(
      screen.getByText(/um e-mail com os detalhes do evento/),
    ).toBeInTheDocument()
  })

  it("shows the texts published in the Studio", () => {
    renderPage({ copy: studioCopy(dashboardSystemCopyPage), live: null })

    for (const key of [
      "confirmationTitle",
      "confirmationReceived",
      "confirmationWarning",
      "confirmationEmail",
    ]) {
      expect(screen.getByText(`Studio: ${key}`)).toBeInTheDocument()
    }
  })

  it("links back to the dashboard", () => {
    renderPage()
    expect(
      screen.getByRole("link", { name: "Voltar para o painel" }),
    ).toHaveAttribute("href", "/dashboard")
  })

  it("sets the page title", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const titleMeta = meta({} as any).find((m) => "title" in m)
    expect(titleMeta).toEqual({ title: "Candidatura enviada | Positiv Party" })
  })
})
