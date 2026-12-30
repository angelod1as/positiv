import { fireEvent } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { PageContent } from "~/business/cms/content.schema"
import { renderWithRouter, screen, waitFor } from "~/test/test-utils"
import { Cover } from "./cover"

const hero: PageContent["hero"] = {
  title: "evento de gente pelada",
  subtitle: [
    {
      _type: "block",
      _key: "b0",
      style: "normal",
      markDefs: [],
      children: [
        { _type: "span", _key: "s0", text: "para pessoas ", marks: [] },
        { _type: "span", _key: "s1", text: "LGBTQIAP+", marks: ["strong"] },
      ],
    },
  ],
}

const prefersReducedMotion = (reduce: boolean) =>
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query === "(prefers-reduced-motion: reduce)",
        media: query,
      }) as MediaQueryList,
  )

// jsdom has no PointerEvent, so the move is a MouseEvent of that type, which
// carries the coordinates the same way.
const movePointer = (target: HTMLElement, clientX: number, clientY: number) =>
  fireEvent(
    target,
    new MouseEvent("pointermove", { bubbles: true, clientX, clientY }),
  )

// jsdom lays nothing out, so the cover is given a box to measure against.
const renderCover = () => {
  renderWithRouter(<Cover content={hero} />)
  const cover = screen.getByTestId("cover")
  cover.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect
  return cover
}

describe("Cover", () => {
  afterEach(() => {
    prefersReducedMotion(false)
  })

  it("renders the Editor's title as the page heading, whole in the HTML", () => {
    renderCover()

    expect(
      screen.getByRole("heading", { level: 1, name: "evento de gente pelada" }),
    ).toBeInTheDocument()
  })

  it("renders the Editor's rich-text subtitle", () => {
    renderCover()

    expect(screen.getByText("LGBTQIAP+").tagName).toBe("STRONG")
  })

  it("moves the light to where the pointer is", () => {
    prefersReducedMotion(false)
    const cover = renderCover()

    movePointer(cover, 100, 150)

    expect(cover.style.getPropertyValue("--light-x")).toBe("25%")
    expect(cover.style.getPropertyValue("--light-y")).toBe("75%")
  })

  it("lowers the light as the page scrolls past the cover, from where the pointer left it", async () => {
    prefersReducedMotion(false)
    const cover = renderCover()
    movePointer(cover, 100, 150)
    cover.getBoundingClientRect = () =>
      ({ left: 0, top: -100, width: 400, height: 200 }) as DOMRect

    fireEvent.scroll(window)

    await waitFor(() =>
      expect(cover.style.getPropertyValue("--light-shift")).toBe("25%"),
    )
    expect(cover.style.getPropertyValue("--light-y")).toBe("75%")
  })

  it("places the light for a page that opens already scrolled", async () => {
    prefersReducedMotion(false)
    const cover = renderCover()
    cover.getBoundingClientRect = () =>
      ({ left: 0, top: -100, width: 400, height: 200 }) as DOMRect

    await waitFor(() =>
      expect(cover.style.getPropertyValue("--light-shift")).toBe("25%"),
    )
  })

  it("keeps the light still for someone who asked for reduced motion", () => {
    prefersReducedMotion(true)
    const cover = renderCover()

    movePointer(cover, 100, 150)

    expect(cover.style.getPropertyValue("--light-x")).toBe("")
  })
})
