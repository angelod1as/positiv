import { isValidElement } from "react"
import { describe, expect, it } from "vitest"

import { pathsOf } from "../../test/errors"
import { sections } from "../../test/sections"
import { validateValueOf } from "../../test/validate"
import { videoSection as videoSectionType } from "./video-section"

const { videoSection } = sections

describe("videoSection", () => {
  it("accepts a title, a YouTube link and a description", async () => {
    expect(await validateValueOf("videoSection", videoSection)).toEqual([])
  })

  it("accepts a video without a title", async () => {
    expect(
      await validateValueOf("videoSection", {
        ...videoSection,
        title: undefined,
      }),
    ).toEqual([])
  })

  it.each(["videoUrl", "videoTitle"])("requires the %s", async (field) => {
    const errors = await validateValueOf("videoSection", {
      ...videoSection,
      [field]: undefined,
    })

    expect(pathsOf(errors)).toContain(`videoSection.${field}`)
  })

  it.each([
    "https://www.youtube.com/watch?v=WIveBynr7Yc",
    "https://youtube.com/watch?v=WIveBynr7Yc",
    "https://youtu.be/WIveBynr7Yc",
    "https://www.youtube.com/embed/WIveBynr7Yc?si=2T_SBw3EwHerW-tf",
    "https://www.youtube.com/shorts/WIveBynr7Yc",
  ])("accepts the YouTube link %s", async (videoUrl) => {
    expect(
      await validateValueOf("videoSection", { ...videoSection, videoUrl }),
    ).toEqual([])
  })

  it.each([
    "https://vimeo.com/123456",
    "http://www.youtube.com/watch?v=WIveBynr7Yc",
    "https://www.youtube.com/@positiv",
    "https://www.youtube.com.example.com/watch?v=WIveBynr7Yc",
  ])("rejects %s", async (videoUrl) => {
    const errors = await validateValueOf("videoSection", {
      ...videoSection,
      videoUrl,
    })

    expect(pathsOf(errors)).toContain("videoSection.videoUrl")
  })

  describe("preview", () => {
    const prepare = videoSectionType.preview?.prepare

    it("shows the title, the link and the video's thumbnail", () => {
      const preview = prepare?.({
        title: "A Positiv em dois minutos",
        videoTitle: "Vídeo de apresentação",
        videoUrl: "https://youtu.be/WIveBynr7Yc",
      })

      expect(preview).toEqual(
        expect.objectContaining({
          title: "A Positiv em dois minutos",
          subtitle: "Vídeo · https://youtu.be/WIveBynr7Yc",
        }),
      )
      expect(isValidElement(preview?.media)).toBe(true)
      expect(
        (preview?.media as { props: { src: string } }).props.src,
      ).toBe("https://i.ytimg.com/vi/WIveBynr7Yc/hqdefault.jpg")
    })

    it("falls back to the description, then to Vídeo, with no thumbnail for a bad link", () => {
      expect(
        prepare?.({
          title: undefined,
          videoTitle: "Vídeo de apresentação",
          videoUrl: "x",
        }),
      ).toEqual({
        title: "Vídeo de apresentação",
        subtitle: "Vídeo · x",
        media: undefined,
      })
      expect(
        prepare?.({ title: undefined, videoTitle: undefined, videoUrl: undefined }),
      ).toEqual({
        title: "Vídeo",
        subtitle: "Vídeo · sem link",
        media: undefined,
      })
    })
  })
})
