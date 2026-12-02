import { describe, expect, it } from "vitest"
import { SYSTEM_COPY_AREAS, SYSTEM_COPY_PAGES } from "./system-copy-pages"

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the %s system copy",
  (_title, page) => {
    it("gives every text in code a field with a Portuguese title", () => {
      const untitled = Object.keys(page.fallback).filter((key) => {
        const field = (page.fields as Record<string, { title?: string }>)[key]
        return !field?.title?.trim()
      })

      expect(untitled).toEqual([])
    })

    it("has no field for a text that is not in code", () => {
      expect(Object.keys(page.fields).sort()).toEqual(
        Object.keys(page.fallback).sort(),
      )
    })

    it("tells the Editor where each text appears", () => {
      const undescribed = Object.entries(page.fields)
        .filter(([, field]) => !field.description.trim())
        .map(([key]) => key)

      expect(undescribed).toEqual([])
    })

    it("uses only the variables each field declares in its code text", () => {
      const tokens = Object.entries(page.fallback).flatMap(([key, text]) =>
        [...text.matchAll(/\{\{([^{}]*)\}\}/g)]
          .map((match) => match[1].trim())
          .filter(
            (name) =>
              !(page.fields as Record<string, { variables: readonly string[] }>)[
                key
              ].variables.includes(name),
          )
          .map((name) => `${key}: {{${name}}}`),
      )

      expect(tokens).toEqual([])
    })
  },
)

describe("the system copy pages", () => {
  it("give every page its own document and preview address", () => {
    const ids = SYSTEM_COPY_PAGES.map((page) => page.documentId)
    const slugs = SYSTEM_COPY_PAGES.map((page) => page.slug)

    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(slugs).size).toBe(slugs.length)
    ids.forEach((id) => expect(id).toMatch(/^systemCopy[A-Z]\w*$/))
  })
})

describe("the system copy areas", () => {
  it("put every page in exactly one area", () => {
    const grouped = SYSTEM_COPY_AREAS.flatMap((area) => area.pages)

    expect(grouped).toEqual([...SYSTEM_COPY_PAGES])
    expect(new Set(grouped).size).toBe(grouped.length)
  })

  it("give the Escala de Likert one document for each of its pages", () => {
    const likert = SYSTEM_COPY_AREAS.find((area) => area.id === "likert")

    expect(likert?.title).toBe("Escala de Likert")
    expect(
      likert?.pages.map((page) => ({ id: page.documentId, title: page.title })),
    ).toEqual([
      { id: "systemCopyLikertAnswer", title: "Responder" },
      { id: "systemCopyLikertHistory", title: "Histórico" },
    ])
  })
})
