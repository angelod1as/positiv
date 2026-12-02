import { describe, expect, it } from "vitest"

import { resolve } from "./presentation"

type Location = { title: string; href: string }

const mainDocuments = (
  resolve as unknown as {
    mainDocuments: {
      resolve: (ctx: { path: string }) => {
        filter: string
        params: Record<string, string>
      }
    }[]
  }
).mainDocuments

const locations = (
  resolve as {
    locations: {
      page: {
        resolve: (doc: { title?: string; address?: string }) => {
          locations: Location[]
        }
      }
      siteSettings: { message?: string; locations: Location[] }
    }
  }
).locations

const systemCopyLocations = (
  resolve as unknown as {
    locations: Record<string, { locations: Location[] }>
  }
).locations

describe("Presentation main documents", () => {
  it("maps the text preview of a page to its system copy document", () => {
    const result = mainDocuments[0].resolve({
      path: "/previa/textos/likert-responder",
    })

    expect(result.filter).toBe("_id == $id")
    expect(result.params).toEqual({ id: "systemCopyLikertAnswer" })
  })

  it("maps a previewed path back to the Page at that address", () => {
    const result = mainDocuments.at(-1)!.resolve({ path: "/sobre/equipe" })

    expect(result.filter).toContain('_type == "page"')
    expect(result.params).toEqual({ address: "/sobre/equipe" })
  })

  it("maps the homepage path to the Page at /", () => {
    expect(mainDocuments.at(-1)!.resolve({ path: "/" }).params).toEqual({
      address: "/",
    })
  })
})

describe("Presentation locations", () => {
  it("places a Page at its own address", () => {
    const result = locations.page.resolve({ title: "Sobre", address: "/sobre" })

    expect(result.locations).toEqual([{ title: "Sobre", href: "/sobre" }])
  })

  it("falls back to the homepage when a Page has no address yet", () => {
    const result = locations.page.resolve({})

    expect(result.locations[0]?.href).toBe("/")
  })

  it("marks Site Settings as shown on every page", () => {
    expect(locations.siteSettings.message).toContain("todas as páginas")
    expect(locations.siteSettings.locations).toEqual([
      { title: "Página inicial", href: "/" },
    ])
  })
})

describe("Presentation locations for system copy", () => {
  it("shows the answer texts in the text preview and on the real answer screen", () => {
    expect(systemCopyLocations.systemCopyLikertAnswer.locations).toEqual([
      { title: "Prévia de textos", href: "/previa/textos/likert-responder" },
      {
        title: "Tela de responder",
        href: "/previa/textos/likert-responder/tela",
      },
    ])
  })

  it("shows the history texts in their own text preview", () => {
    expect(systemCopyLocations.systemCopyLikertHistory.locations).toEqual([
      { title: "Prévia de textos", href: "/previa/textos/likert-historico" },
    ])
  })
})
