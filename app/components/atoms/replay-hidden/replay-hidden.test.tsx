import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ReplayHidden } from "./replay-hidden"

describe("ReplayHidden", () => {
  it("shows what it wraps to the person on the page", () => {
    render(<ReplayHidden>Homem cis</ReplayHidden>)

    expect(screen.getByText("Homem cis")).toBeVisible()
  })

  // Umami's recorder is configured with the Block Selector
  // `[data-umami-block]`: the replay draws a box where the element was and
  // leaves out everything in it.
  it("carries the attribute Umami's recorder leaves out of the replay", () => {
    render(<ReplayHidden>Homem cis</ReplayHidden>)

    expect(screen.getByText("Homem cis")).toHaveAttribute("data-umami-block")
  })

  // The recorder replaces the element with an empty box of the same size and
  // keeps only its class, so the class is what paints that box in the replay.
  // A `display: contents` element has no size: its box would be invisible.
  it("is a box of its own, with the class that paints it in the replay", () => {
    render(<ReplayHidden className="mt-auto">Homem cis</ReplayHidden>)

    const hidden = screen.getByText("Homem cis")
    expect(hidden.tagName).toBe("DIV")
    expect(hidden).toHaveClass("replay-hidden", "mt-auto")
    expect(hidden).not.toHaveClass("contents")
  })

  it("can be a paragraph, for text that sits where a paragraph goes", () => {
    render(<ReplayHidden as="p">Olá, Ana</ReplayHidden>)

    const hidden = screen.getByText("Olá, Ana")
    expect(hidden.tagName).toBe("P")
    expect(hidden).toHaveAttribute("data-umami-block")
    expect(hidden).toHaveClass("replay-hidden")
  })
})
