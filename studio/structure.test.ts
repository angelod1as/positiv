import type { StructureBuilder, StructureResolverContext } from "sanity/structure"
import { describe, expect, it } from "vitest"

import { structure } from "./structure"

type Node = {
  title?: string
  documentId?: string
  items?: Node[]
  child?: Node
}

const recorded = Symbol("recorded")
const recordedKeys = new Set(["title", "documentId", "items", "child"])

// Records only what an Editor sees: titles, the document each item opens and
// the items of each list. Every other builder call passes through.
function recordingBuilder(): StructureBuilder {
  const node = () => {
    const state: Node = {}
    const proxy: object = new Proxy(state, {
      get(_target, key) {
        if (key === recorded) return state
        return (value: unknown) => {
          if (recordedKeys.has(key as string)) {
            Object.assign(state, { [key]: value })
          }
          return proxy
        }
      },
    })
    return proxy
  }
  return new Proxy({} as StructureBuilder, { get: () => () => node() })
}

const read = (builder: unknown): Node =>
  (builder as Record<symbol, Node>)[recorded]

const itemsOf = (item: Node): Node[] =>
  ((item.child ? read(item.child) : item).items ?? []).map(read)

const open = (from: Node, ...titles: string[]): Node =>
  titles.reduce<Node>((current, title) => {
    const item = itemsOf(current).find((candidate) => candidate.title === title)
    if (!item) throw new Error(`No "${title}" in the Studio sidebar`)
    return item
  }, from)

const titlesIn = (item: Node) => itemsOf(item).map((candidate) => candidate.title)

describe("the Studio sidebar", () => {
  const root = read(
    structure(recordingBuilder(), {} as StructureResolverContext),
  )

  it("has no Escala de Likert outside Sistema", () => {
    expect(titlesIn(root)).not.toContain("Escala de Likert")
  })

  it("keeps the Escala de Likert in Sistema, one document per part", () => {
    const likert = open(root, "Sistema", "Escala de Likert")

    expect(titlesIn(likert)).toEqual(["Afirmações", "Responder", "Histórico"])
    expect(
      itemsOf(likert).map((item) => read(item.child).documentId),
    ).toEqual(["likertScale", "systemCopyLikertAnswer", "systemCopyLikertHistory"])
  })
})
