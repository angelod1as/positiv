import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { likertProgressCopy as copy } from "~/copy/admin"
import { LikertProgress } from "./likert-progress"

describe("LikertProgress", () => {
  const counts = {
    everyone: { answered: 6, total: 1186 },
    veterans: { answered: 6, total: 457 },
  }

  it("should say who counts, on the screen", () => {
    render(<LikertProgress {...counts} />)

    expect(screen.getByText(copy.rule)).toBeInTheDocument()
  })

  it("should show answered, missing and the proportion for everyone", () => {
    render(<LikertProgress {...counts} />)

    const everyone = screen.getByRole("group", { name: copy.everyone })
    expect(within(everyone).getByText("6")).toBeInTheDocument()
    expect(within(everyone).getByText("de 1.186")).toBeInTheDocument()
    expect(within(everyone).getByText("Faltam 1.180 · 0,5% responderam")).toBeInTheDocument()
  })

  it("should show the same for veterans apart", () => {
    render(<LikertProgress {...counts} />)

    const veterans = screen.getByRole("group", { name: copy.veterans })
    expect(within(veterans).getByText("de 457")).toBeInTheDocument()
    expect(within(veterans).getByText("Faltam 451 · 1,3% responderam")).toBeInTheDocument()
  })

  it("should fill a bar to the proportion, read out in words", () => {
    render(<LikertProgress {...counts} />)

    const bar = within(
      screen.getByRole("group", { name: copy.everyone }),
    ).getByRole("progressbar")
    expect(bar).toHaveAttribute("aria-valuenow", "6")
    expect(bar).toHaveAttribute("aria-valuemax", "1186")
    expect(bar).toHaveAttribute("aria-valuetext", "6 de 1.186 responderam")
  })

  it("should show zero rather than break when no one counts yet", () => {
    render(
      <LikertProgress
        everyone={{ answered: 0, total: 0 }}
        veterans={{ answered: 0, total: 0 }}
      />,
    )

    const everyone = screen.getByRole("group", { name: copy.everyone })
    expect(within(everyone).getByText("Faltam 0 · 0% responderam")).toBeInTheDocument()
    expect(within(everyone).getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "1",
    )
  })
})
