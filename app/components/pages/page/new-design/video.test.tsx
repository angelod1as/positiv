import type {
  ContentSourceMap,
  InitializedStegaConfig,
} from "@sanity/client/stega"
import { stegaClean, stegaEncodeSourceMap } from "@sanity/client/stega"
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

// The video's title as the Presentation preview hands it over: with the
// hidden characters that tell Studio where it came from.
const asInPreview = (value: string) => {
  const sourceMap: ContentSourceMap = {
    documents: [{ _id: "page-home", _type: "page" }],
    paths: ["$['sections'][0]['videoTitle']"],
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

describe("Video", () => {
  it("waits to load the embed until the reader nears it", () => {
    render(<Video content={content} />)

    expect(screen.getByTitle("Vídeo de apresentação da Positiv")).toHaveAttribute(
      "loading",
      "lazy",
    )
  })

  it("names the frame without the preview's hidden characters", () => {
    const videoTitle = asInPreview("Vídeo de apresentação da Positiv")
    expect(videoTitle).not.toBe(stegaClean(videoTitle))

    render(<Video content={{ ...content, videoTitle }} />)

    expect(screen.getByTitle("Vídeo de apresentação da Positiv")).toBeInTheDocument()
  })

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
