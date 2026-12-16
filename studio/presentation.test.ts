import { describe, expect, it } from "vitest"

import { resolve } from "./presentation"

type Location = { title: string; href: string }

const mainDocuments = (
  resolve as unknown as {
    mainDocuments: {
      route: string | string[]
      filter?: string
      resolve?: (ctx: { path: string }) => {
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
      systemCopyAuth: { locations: Location[] }
      systemCopyShared: { locations: Location[] }
    }
  }
).locations

describe("Presentation main documents", () => {
  it("maps a previewed path back to the Page at that address", () => {
    const result = mainDocuments.at(-1)!.resolve!({ path: "/sobre/equipe" })

    expect(result.filter).toContain('_type == "page"')
    expect(result.params).toEqual({ address: "/sobre/equipe" })
  })

  it("maps the homepage path to the Page at /", () => {
    expect(mainDocuments.at(-1)!.resolve!({ path: "/" }).params).toEqual({
      address: "/",
    })
  })
})

describe("the Entrar e criar conta texts", () => {
  const screens = [
    { title: "Entrar", href: "/entrar" },
    { title: "Esqueci minha senha", href: "/entrar/esqueci" },
    { title: "Criar conta", href: "/registrar" },
    { title: "Confirme sua conta", href: "/registrar/confirmar-email" },
    { title: "Erro ao criar conta", href: "/registrar/erro" },
  ]

  it("open on each public screen they appear on", () => {
    expect(locations.systemCopyAuth.locations).toEqual(screens)
  })

  it("are the main document of those screens, ahead of any Page", () => {
    const auth = mainDocuments[0]

    expect(auth.route).toEqual(screens.map((screen) => screen.href))
    expect(auth.filter).toBe('_id == "systemCopyAuth"')
  })
})

describe("the Textos compartilhados", () => {
  it("open on the public feedback page and on the age question, over the homepage", () => {
    expect(locations.systemCopyShared.locations).toEqual([
      { title: "Feedback", href: "/feedback" },
      { title: "Aviso +18", href: "/" },
    ])
  })

  it("are the main document of the feedback page, but leave the homepage to its Page", () => {
    const shared = mainDocuments[1]

    expect(shared.route).toEqual(["/feedback"])
    expect(shared.filter).toBe('_id == "systemCopyShared"')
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
