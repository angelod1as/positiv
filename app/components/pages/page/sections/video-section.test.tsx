import {
  type ContentSourceMap,
  type InitializedStegaConfig,
  stegaClean,
  stegaEncodeSourceMap,
} from "@sanity/client/stega"
import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "~/test/test-utils"
import { OverlayProvider } from "../overlay/overlay-provider"
import { VideoSection } from "./video-section"

// Encodes the link as the draft client would if it ever encoded one: the
// default filter skips URLs today, so this forces the encoding through.
function stegaEncoded(value: string): string {
  const sourceMap: ContentSourceMap = {
    documents: [{ _id: "page-1", _type: "page" }],
    paths: ["$['sections'][0]['videoUrl']"],
    mappings: {
      "$['v']": {
        type: "value",
        source: { type: "documentValue", document: 0, path: 0 },
      },
    },
  }
  const config = {
    enabled: true,
    studioUrl: "https://positiv.sanity.studio",
    filter: () => true,
  } as unknown as InitializedStegaConfig
  return (stegaEncodeSourceMap({ v: value }, sourceMap, config) as { v: string })
    .v
}

const content = {
  _type: "videoSection" as const,
  _key: "video",
  title: "A Positiv em dois minutos",
  videoUrl: "https://youtu.be/dQw4w9WgXcQ",
  videoTitle: "Vídeo de apresentação da Positiv",
}

describe("VideoSection", () => {
  it("embeds the Editor's YouTube video, described for screen readers", () => {
    render(<VideoSection content={content} />)

    expect(
      screen.getByTitle("Vídeo de apresentação da Positiv"),
    ).toHaveAttribute("src", "https://www.youtube.com/embed/dQw4w9WgXcQ")
  })

  it("plays a vertical Short in the same horizontal frame", () => {
    render(
      <VideoSection
        content={{
          ...content,
          videoUrl: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
        }}
      />,
    )

    const video = screen.getByTitle("Vídeo de apresentação da Positiv")
    expect(video).toHaveAttribute(
      "src",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
    )
    expect(video.parentElement).toHaveClass("aspect-video")
  })

  it("titles the Section with the Editor's title", () => {
    render(<VideoSection content={content} />)

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "A Positiv em dois minutos",
      }),
    ).toBeInTheDocument()
  })

  it("renders no heading when the Editor left the title empty", () => {
    render(<VideoSection content={{ ...content, title: null }} />)

    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  })

  it("reads a link that carries the draft preview's hidden characters", () => {
    const videoUrl = stegaEncoded(content.videoUrl)
    expect(videoUrl).not.toBe(stegaClean(videoUrl))

    render(<VideoSection content={{ ...content, videoUrl }} />)

    expect(
      screen.getByTitle("Vídeo de apresentação da Positiv"),
    ).toHaveAttribute("src", "https://www.youtube.com/embed/dQw4w9WgXcQ")
  })

  it("marks the video for click-to-edit in draft mode", async () => {
    render(
      <OverlayProvider pageId="page-1" studioUrl="https://positiv.sanity.studio">
        <VideoSection content={{ ...content, _key: "video-block" }} />
      </OverlayProvider>,
    )

    // The overlay builder arrives with the dynamically imported draft chunk, so
    // the attribute fills in after the first paint.
    await waitFor(() => {
      const attr = screen
        .getByTitle("Vídeo de apresentação da Positiv")
        .parentElement?.getAttribute("data-sanity")
      expect(attr).toContain("id=page-1")
      expect(attr).toContain("type=page")
      expect(attr).toContain("path=sections:video-block.videoUrl")
    })
  })

  it("carries no edit attribute outside draft mode", () => {
    render(<VideoSection content={content} />)

    expect(
      screen.getByTitle("Vídeo de apresentação da Positiv").parentElement,
    ).not.toHaveAttribute("data-sanity")
  })
})
