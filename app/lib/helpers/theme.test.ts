import { describe, expect, it } from "vitest"
import {
  forgetThemeCookie,
  THEME_COOKIE,
  themeCookie,
  themeFromCookieHeader,
} from "./theme"

describe("themeFromCookieHeader", () => {
  it("reads a dark choice", () => {
    expect(themeFromCookieHeader(`${THEME_COOKIE}=dark`)).toBe("dark")
  })

  it("reads a light choice among other cookies", () => {
    expect(themeFromCookieHeader(`a=1; ${THEME_COOKIE}=light; b=2`)).toBe(
      "light",
    )
  })

  it("follows the system without a cookie", () => {
    expect(themeFromCookieHeader(null)).toBeNull()
    expect(themeFromCookieHeader("")).toBeNull()
  })

  it("follows the system for a value it does not know", () => {
    expect(themeFromCookieHeader(`${THEME_COOKIE}=sepia`)).toBeNull()
  })

  it("does not take a cookie whose name only ends like it", () => {
    expect(themeFromCookieHeader(`my${THEME_COOKIE}=dark`)).toBeNull()
  })
})

describe("themeCookie", () => {
  it("remembers the choice for a year on the whole site", () => {
    expect(themeCookie("dark")).toBe(
      `${THEME_COOKIE}=dark; Path=/; Max-Age=31536000; SameSite=Lax`,
    )
  })
})

describe("forgetThemeCookie", () => {
  it("drops the choice, so the page follows the system again", () => {
    expect(forgetThemeCookie()).toBe(
      `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`,
    )
  })
})
