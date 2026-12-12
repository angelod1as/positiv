import { describe, expect, it } from "vitest"

import { newDesignCookie, resolveNewDesign } from "./new-design.server"

async function cookieFor(value: boolean) {
  const setCookie = await newDesignCookie.serialize(value)
  return setCookie.split(";")[0]
}

function requestFor(path: string, cookie?: string) {
  return new Request(`http://localhost${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  })
}

describe("resolveNewDesign", () => {
  it("leaves the current design on for a visitor without the key", async () => {
    const result = await resolveNewDesign(requestFor("/"))

    expect(result).toEqual({ newDesign: false, setCookie: null })
  })

  it("turns the key on with ?new_design=true and remembers it", async () => {
    const result = await resolveNewDesign(requestFor("/eventos?new_design=true"))

    expect(result.newDesign).toBe(true)
    expect(result.setCookie).toContain("new-design=")
    expect(result.setCookie).toContain("Path=/")
    expect(result.setCookie).toContain("HttpOnly")
    expect(result.setCookie).toContain("SameSite=Lax")
    expect(await newDesignCookie.parse(result.setCookie)).toBe(true)
  })

  it("keeps the key on from the cookie on a later visit", async () => {
    const result = await resolveNewDesign(requestFor("/", await cookieFor(true)))

    expect(result).toEqual({ newDesign: true, setCookie: null })
  })

  it("turns the key off with ?new_design=false and clears the cookie", async () => {
    const result = await resolveNewDesign(
      requestFor("/?new_design=false", await cookieFor(true)),
    )

    expect(result.newDesign).toBe(false)
    expect(result.setCookie).toContain("Max-Age=0")
  })

  it("ignores any other value of the parameter", async () => {
    const result = await resolveNewDesign(
      requestFor("/?new_design=yes", await cookieFor(true)),
    )

    expect(result).toEqual({ newDesign: true, setCookie: null })
  })

  it("reads a corrupt cookie as the key being off", async () => {
    const result = await resolveNewDesign(requestFor("/", "new-design=%%%"))

    expect(result).toEqual({ newDesign: false, setCookie: null })
  })
})
