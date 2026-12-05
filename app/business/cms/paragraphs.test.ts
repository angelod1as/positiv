import { describe, expect, it } from "vitest"
import { paragraphBlocks } from "./paragraphs"

const textsOf = (blocks: ReturnType<typeof paragraphBlocks>) =>
  blocks.map((block) => block.children.map((span) => span.text).join(""))

describe("paragraphBlocks", () => {
  it("makes one paragraph of each text between blank lines", () => {
    expect(
      textsOf(paragraphBlocks("Primeiro.\n\nSegundo.\n\nTerceiro.")),
    ).toEqual(["Primeiro.", "Segundo.", "Terceiro."])
  })

  it("drops the empty paragraphs and the spaces around each one", () => {
    expect(
      textsOf(paragraphBlocks("\n\nPrimeiro. \n\n \n\n\n Segundo.\n\n")),
    ).toEqual(["Primeiro.", "Segundo."])
  })

  it("keeps a single line break inside its paragraph", () => {
    expect(textsOf(paragraphBlocks("Uma linha\noutra linha"))).toEqual([
      "Uma linha\noutra linha",
    ])
  })

  it("writes plain, unformatted paragraphs with unique keys", () => {
    const blocks = paragraphBlocks("Primeiro.\n\nSegundo.")

    expect(blocks[0]).toEqual({
      _type: "block",
      _key: expect.any(String),
      style: "normal",
      markDefs: [],
      children: [
        { _type: "span", _key: expect.any(String), text: "Primeiro.", marks: [] },
      ],
    })
    const keys = blocks.flatMap((block) => [
      block._key,
      ...block.children.map((span) => span._key),
    ])
    expect(new Set(keys).size).toBe(keys.length)
  })

  it("gives the same text the same keys, so a re-run changes nothing", () => {
    expect(paragraphBlocks("Primeiro.\n\nSegundo.")).toEqual(
      paragraphBlocks("Primeiro.\n\nSegundo."),
    )
  })
})
