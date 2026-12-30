import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { useNewDesign } from "./use-new-design"

function Probe() {
  return <p>{useNewDesign() ? "new" : "today"}</p>
}

const renderUnderRoot = (rootData: unknown, path = "/") => {
  const router = createMemoryRouter(
    [{ id: "root", path: "*", Component: Probe, loader: () => rootData }],
    {
      initialEntries: [path],
      hydrationData: { loaderData: { root: rootData } },
    },
  )
  return render(<RouterProvider router={router} />)
}

describe("useNewDesign", () => {
  it("is on when the root loader turned the new design on", () => {
    renderUnderRoot({ newDesign: true })

    expect(screen.getByText("new")).toBeInTheDocument()
  })

  it("is off when the root loader left the new design off", () => {
    renderUnderRoot({ newDesign: false })

    expect(screen.getByText("today")).toBeInTheDocument()
  })

  it("is off in the admin, which keeps today's look", () => {
    renderUnderRoot({ newDesign: true }, "/admin/pages")

    expect(screen.getByText("today")).toBeInTheDocument()
  })

  it("is off when there is no root data, as when the root loader failed", () => {
    renderUnderRoot(null)

    expect(screen.getByText("today")).toBeInTheDocument()
  })
})
