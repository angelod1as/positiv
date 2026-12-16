import { afterEach, describe, expect, it, vi } from "vitest"

const { ENV } = vi.hoisted(() => ({ ENV: {} as Record<string, unknown> }))
vi.mock("varlock/env", () => ({ ENV }))

import { ageConfirmedSetCookie, isAgeConfirmed } from "./age-gate.server"

const withCookie = (cookie: string | null) =>
  new Request("http://localhost/", {
    headers: cookie === null ? {} : { Cookie: cookie },
  })

describe("isAgeConfirmed", () => {
  it("is false for a browser that never answered", () => {
    expect(isAgeConfirmed(withCookie(null))).toBe(false)
  })

  it("is true once the answer is in the cookie, among others", () => {
    expect(isAgeConfirmed(withCookie("a=1; maior-de-18=sim; b=2"))).toBe(true)
  })

  it("is false for any other value or a lookalike name", () => {
    expect(isAgeConfirmed(withCookie("maior-de-18=nao"))).toBe(false)
    expect(isAgeConfirmed(withCookie("x-maior-de-18=sim"))).toBe(false)
  })
})

describe("ageConfirmedSetCookie", () => {
  afterEach(() => {
    delete ENV.APP_ENV
  })

  it("lasts the browser session only, on the whole site", () => {
    const cookie = ageConfirmedSetCookie()

    expect(cookie).toMatch(/^maior-de-18=sim; /)
    expect(cookie).toContain("Path=/")
    expect(cookie).toContain("HttpOnly")
    expect(cookie).not.toMatch(/Max-Age|Expires/i)
    expect(cookie).toContain("SameSite=Lax")
    expect(cookie).not.toContain("Secure")
  })

  it("rides the Studio's framed preview in production", () => {
    ENV.APP_ENV = "production"

    const cookie = ageConfirmedSetCookie()

    expect(cookie).toContain("SameSite=None")
    expect(cookie).toContain("Secure")
    expect(cookie).toContain("Partitioned")
  })
})
