import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "~/test/test-utils"
import { OverlayProvider } from "../overlay/overlay-provider"
import { Video } from "./video"

const content = {
  _type: "videoSection" as const,
  _key: "video",
  title: "A Positiv em dois minutos",
  videoUrl: "https://youtu.be/dQw4w9WgXcQ",
  videoTitle: "Vídeo de apresentação da Positiv",
}

describe("Video", () => {
  it("embeds the Editor's YouTube video in a horizontal frame under its title", () => {
    render(<Video content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "A Positiv em dois minutos" }),
    ).toBeInTheDocument()
    const video = screen.getByTitle("Vídeo de apresentação da Positiv")
    expect(video).toHaveAttribute(
      "src",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
    )
    expect(video.parentElement).toHaveClass("aspect-video")
  })

  it("renders no heading when the Editor left the title empty", () => {
    render(<Video content={{ ...content, title: null }} />)

    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  })

  it("marks the video for click-to-edit in draft mode", async () => {
    render(
      <OverlayProvider pageId="page-1" studioUrl="https://positiv.sanity.studio">
        <Video content={{ ...content, _key: "video-block" }} />
      </OverlayProvider>,
    )

    await waitFor(() => {
      expect(
        screen
          .getByTitle("Vídeo de apresentação da Positiv")
          .parentElement?.getAttribute("data-sanity"),
      ).toContain("path=sections:video-block.videoUrl")
    })
  })
})
