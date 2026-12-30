import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import { Card } from "./card"

describe("Card", () => {
  it("hands its look to the only child", () => {
    render(
      <Card asChild>
        <article aria-label="Festa de verão">Sábado, 18h</article>
      </Card>,
    )

    const card = screen.getByRole("article", { name: "Festa de verão" })
    expect(card).toHaveTextContent("Sábado, 18h")
    expect(card).toHaveClass("rounded-card")
  })

  it("is filled with the card color by default and outlined in ink on request", () => {
    render(
      <>
        <Card data-testid="filled">Passo</Card>
        <Card data-testid="outlined" variant="outlined">
          Evento
        </Card>
      </>,
    )

    expect(screen.getByTestId("filled")).toHaveClass("bg-card")
    expect(screen.getByTestId("filled")).not.toHaveClass("border-2")
    expect(screen.getByTestId("outlined")).toHaveClass("border-2", "border-ink")
  })
})
