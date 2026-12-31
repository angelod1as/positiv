import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "~/test/test-utils"
import { OverlayProvider } from "../overlay/overlay-provider"
import { Picture } from "./picture"

const content = {
  _type: "imageSection" as const,
  _key: "image",
  image: {
    url: "https://cdn.sanity.io/images/test/development/abc-1000x184.png",
    alt: "Imagem de exemplo",
    width: 1000,
    height: 184,
  },
  caption: "Uma legenda de exemplo",
}

describe("Picture", () => {
  it("renders the image at its size, with its alt text and the card's corners", () => {
    render(<Picture content={content} />)

    const image = screen.getByRole("img", { name: "Imagem de exemplo" })
    expect(image).toHaveAttribute("src", content.image.url)
    expect(image).toHaveAttribute("width", "1000")
    expect(image).toHaveAttribute("height", "184")
    expect(image).toHaveClass("rounded-card")
  })

  it("captions the image with the Editor's caption", () => {
    render(<Picture content={content} />)

    expect(screen.getByText("Uma legenda de exemplo").tagName).toBe(
      "FIGCAPTION",
    )
  })

  it("renders no caption when the Editor left it empty", () => {
    const { container } = render(
      <Picture content={{ ...content, caption: null }} />,
    )

    expect(container.querySelector("figcaption")).toBeNull()
  })

  it("marks the image for click-to-edit in draft mode", async () => {
    render(
      <OverlayProvider pageId="page-1" studioUrl="https://positiv.sanity.studio">
        <Picture content={{ ...content, _key: "img-block" }} />
      </OverlayProvider>,
    )

    await waitFor(() => {
      expect(
        screen
          .getByRole("img", { name: "Imagem de exemplo" })
          .getAttribute("data-sanity"),
      ).toContain("path=sections:img-block.image")
    })
  })
})
