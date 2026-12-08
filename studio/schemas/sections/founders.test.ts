import type { ConditionalPropertyCallbackContext } from "sanity"
import { describe, expect, it } from "vitest"

import { pathsOf } from "../../test/errors"
import { validateValueOf } from "../../test/validate"
import { founders as foundersType } from "./founders"

function personReference(key: string, ref: string) {
  return { _type: "reference", _key: key, _ref: ref }
}

const founders = {
  _type: "founders",
  title: "Quem faz a Positiv?",
  people: [
    personReference("j", "person-julia"),
    personReference("a", "person-angelo"),
  ],
  videoUrl: "https://www.youtube.com/watch?v=WIveBynr7Yc",
  videoTitle: "Vídeo de apresentação da Positiv",
}

describe("founders", () => {
  it("accepts a title, people and a video", async () => {
    expect(await validateValueOf("founders", founders)).toEqual([])
  })

  it.each(["title", "people"])(
    "requires the %s",
    async (field) => {
      const errors = await validateValueOf("founders", {
        ...founders,
        [field]: undefined,
      })

      expect(pathsOf(errors)).toContain(`founders.${field}`)
    },
  )

  // The video moves to its own Vídeo Section: a migrated Quem faz a Positiv
  // has none, and must still publish.
  it("accepts no video at all", async () => {
    expect(
      await validateValueOf("founders", {
        ...founders,
        videoUrl: undefined,
        videoTitle: undefined,
      }),
    ).toEqual([])
  })

  it("still requires the description of a video it holds", async () => {
    const errors = await validateValueOf("founders", {
      ...founders,
      videoTitle: undefined,
    })

    expect(pathsOf(errors)).toContain("founders.videoTitle")
  })

  describe("the old video fields", () => {
    const field = (name: string) => {
      const found = foundersType.fields.find(
        (candidate) => candidate.name === name,
      )
      if (!found) throw new Error(`No field ${name}`)
      return found
    }

    const hiddenWith = (name: string, value: unknown) => {
      const found = field(name)
      const hidden = "hidden" in found ? found.hidden : undefined
      return typeof hidden === "function"
        ? hidden({ value } as ConditionalPropertyCallbackContext)
        : hidden
    }

    it.each(["videoUrl", "videoTitle"])(
      "hides %s once it is empty, so no new video goes there",
      (name) => {
        expect(hiddenWith(name, undefined)).toBe(true)
        expect(hiddenWith(name, "something")).toBe(false)
      },
    )

    it.each(["videoUrl", "videoTitle"])(
      "points %s at the Vídeo block",
      (name) => {
        const found = field(name)
        expect("deprecated" in found && found.deprecated?.reason).toMatch(
          /bloco Vídeo/,
        )
      },
    )
  })

  it("rejects an empty list of people", async () => {
    const errors = await validateValueOf("founders", {
      ...founders,
      people: [],
    })

    expect(pathsOf(errors)).toContain("founders.people")
  })

  it("rejects the same person twice", async () => {
    const errors = await validateValueOf("founders", {
      ...founders,
      people: [
        personReference("j", "person-julia"),
        personReference("k", "person-julia"),
      ],
    })

    expect(pathsOf(errors)).toContain("founders.people.k")
  })

  it.each([
    "https://www.youtube.com/watch?v=WIveBynr7Yc",
    "https://youtube.com/watch?v=WIveBynr7Yc",
    "https://youtu.be/WIveBynr7Yc",
    "https://www.youtube.com/embed/WIveBynr7Yc?si=2T_SBw3EwHerW-tf",
  ])("accepts the YouTube link %s", async (videoUrl) => {
    expect(
      await validateValueOf("founders", { ...founders, videoUrl }),
    ).toEqual([])
  })

  it.each([
    "https://vimeo.com/123456",
    "http://www.youtube.com/watch?v=WIveBynr7Yc",
    "https://www.youtube.com/@positiv",
    "https://www.youtube.com.example.com/watch?v=WIveBynr7Yc",
  ])("rejects %s", async (videoUrl) => {
    const errors = await validateValueOf("founders", { ...founders, videoUrl })

    expect(pathsOf(errors)).toContain("founders.videoUrl")
  })
})
