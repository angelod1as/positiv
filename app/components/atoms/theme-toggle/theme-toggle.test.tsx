import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { headerCopy } from "~/copy/layout"
import { render, screen } from "~/test/test-utils"
import { ThemeToggle } from "./theme-toggle"

function systemPrefersDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" && dark,
      media: query,
    })),
  )
}

function clearThemeCookie() {
  document.cookie = "theme=; Path=/; Max-Age=0"
}

describe("ThemeToggle", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-theme")
    clearThemeCookie()
    vi.unstubAllGlobals()
  })

  it("is a named button, so a screen reader says what it does", () => {
    render(<ThemeToggle />)

    expect(
      screen.getByRole("button", { name: headerCopy.themeToggle }),
    ).toBeInTheDocument()
  })

  it("turns a light system dark and remembers it", async () => {
    systemPrefersDark(false)
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole("button"))

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark")
    expect(document.cookie).toContain("theme=dark")
  })

  it("turns a dark system light and remembers it", async () => {
    systemPrefersDark(true)
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole("button"))

    expect(document.documentElement.getAttribute("data-theme")).toBe("light")
    expect(document.cookie).toContain("theme=light")
  })

  it("flips a theme the person already chose", async () => {
    systemPrefersDark(false)
    document.documentElement.setAttribute("data-theme", "dark")
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole("button"))

    expect(document.documentElement.getAttribute("data-theme")).toBe("light")
    expect(document.cookie).toContain("theme=light")
  })
})
