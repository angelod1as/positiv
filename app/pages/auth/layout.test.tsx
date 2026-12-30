import { render, screen } from "@testing-library/react"
import { createRoutesStub } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"

const newDesign = vi.hoisted(() => ({ on: false }))

vi.mock("~/lib/hooks/use-new-design", () => ({
  useNewDesign: () => newDesign.on,
}))

import Layout from "./layout"

const renderLayout = () => {
  const Stub = createRoutesStub([
    {
      path: "/entrar",
      Component: Layout,
      children: [{ index: true, Component: () => <p>o formulário</p> }],
    },
  ])
  return render(<Stub initialEntries={["/entrar"]} />)
}

describe("the sign-in layout", () => {
  afterEach(() => {
    newDesign.on = false
  })

  it("keeps today's narrow column with the key off", () => {
    renderLayout()

    expect(screen.getByText("o formulário").parentElement).toHaveClass(
      "max-w-xs",
    )
  })

  it("gives the form a wider column beside the texture under the new design", () => {
    newDesign.on = true
    renderLayout()

    expect(screen.getByText("o formulário").parentElement).toHaveClass(
      "max-w-md",
    )
    expect(screen.getByRole("link").parentElement).toHaveClass("bg-malha-dim")
  })
})
