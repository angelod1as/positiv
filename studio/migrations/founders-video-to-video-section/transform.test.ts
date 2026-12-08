import { describe, expect, it } from "vitest"

import { moveFoundersVideo } from "./transform"

const founders = {
  _type: "founders",
  _key: "founders",
  title: "Quem faz a Positiv?",
  people: [{ _type: "reference", _key: "j", _ref: "person-julia" }],
  videoUrl: "https://www.youtube.com/watch?v=WIveBynr7Yc",
  videoTitle: "Vídeo de apresentação",
}

const feedback = { _type: "feedback", _key: "feedback", title: "Feedback" }

describe("moveFoundersVideo", () => {
  it("moves the video into a Vídeo Section right after Quem faz a Positiv", () => {
    expect(moveFoundersVideo([founders, feedback])).toEqual([
      {
        _type: "founders",
        _key: "founders",
        title: "Quem faz a Positiv?",
        people: founders.people,
      },
      {
        _type: "videoSection",
        _key: "founders-video",
        videoUrl: founders.videoUrl,
        videoTitle: founders.videoTitle,
      },
      feedback,
    ])
  })

  it("moves the video of every Quem faz a Positiv on the Page", () => {
    const second = { ...founders, _key: "again", videoUrl: "https://youtu.be/x" }

    expect(
      moveFoundersVideo([founders, feedback, second])?.map(({ _key }) => _key),
    ).toEqual(["founders", "founders-video", "feedback", "again", "again-video"])
  })

  it("moves a link without a description, leaving the Studio to ask for it", () => {
    const [, video] =
      moveFoundersVideo([{ ...founders, videoTitle: undefined }]) ?? []

    expect(video).toEqual({
      _type: "videoSection",
      _key: "founders-video",
      videoUrl: founders.videoUrl,
    })
  })

  it("drops a description left without a link, moving nothing", () => {
    expect(
      moveFoundersVideo([{ ...founders, videoUrl: undefined }]),
    ).toEqual([
      {
        _type: "founders",
        _key: "founders",
        title: "Quem faz a Positiv?",
        people: founders.people,
      },
    ])
  })

  it("treats a null video field as no video, as the query's defined() does", () => {
    expect(
      moveFoundersVideo([{ ...founders, videoUrl: null, videoTitle: null }]),
    ).toBeNull()
  })

  it("treats an empty link as no link, moving nothing", () => {
    expect(moveFoundersVideo([{ ...founders, videoUrl: "  " }])).toEqual([
      {
        _type: "founders",
        _key: "founders",
        title: "Quem faz a Positiv?",
        people: founders.people,
      },
    ])
  })

  it("picks a key no other Section on the Page uses", () => {
    const taken = { ...feedback, _key: "founders-video" }

    expect(
      moveFoundersVideo([founders, taken])?.map(({ _key }) => _key),
    ).toEqual(["founders", "founders-video-2", "founders-video"])
  })

  it("returns null when there is nothing to move, so a second run writes nothing", () => {
    const migrated = moveFoundersVideo([founders, feedback])

    expect(moveFoundersVideo(migrated ?? [])).toBeNull()
    expect(moveFoundersVideo([feedback])).toBeNull()
  })
})
