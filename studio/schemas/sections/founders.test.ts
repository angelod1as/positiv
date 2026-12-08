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
}

describe("founders", () => {
  it("accepts a title and people", async () => {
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

  // The video moved to the Vídeo Section (WEB-120).
  it("holds no video fields", () => {
    expect(foundersType.fields.map(({ name }) => name)).toEqual([
      "title",
      "people",
    ])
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
})
