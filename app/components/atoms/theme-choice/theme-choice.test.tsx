import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { headerCopy } from "~/copy/layout"
import { render, screen } from "~/test/test-utils"
import { ThemeChoice } from "./theme-choice"

const html = document.documentElement
const button = (name: string) => screen.getByRole("button", { name })
const pressed = (name: string) => button(name).getAttribute("aria-pressed")

describe("ThemeChoice", () => {
  afterEach(() => {
    html.removeAttribute("data-theme")
    document.cookie = "theme=; Path=/; Max-Age=0"
  })

  it("names the group, so a screen reader says what the buttons are for", () => {
    render(<ThemeChoice theme={null} />)

    expect(
      screen.getByRole("group", { name: headerCopy.theme }),
    ).toBeInTheDocument()
  })

  it("marks System when the person never chose", () => {
    render(<ThemeChoice theme={null} />)

    expect(pressed(headerCopy.themeSystem)).toBe("true")
    expect(pressed(headerCopy.themeLight)).toBe("false")
    expect(pressed(headerCopy.themeDark)).toBe("false")
  })

  it("marks the theme the person chose", () => {
    render(<ThemeChoice theme="dark" />)

    expect(pressed(headerCopy.themeDark)).toBe("true")
    expect(pressed(headerCopy.themeSystem)).toBe("false")
  })

  it("turns the page dark and remembers it", async () => {
    render(<ThemeChoice theme={null} />)

    await userEvent.click(button(headerCopy.themeDark))

    expect(html.getAttribute("data-theme")).toBe("dark")
    expect(document.cookie).toContain("theme=dark")
    expect(pressed(headerCopy.themeDark)).toBe("true")
  })

  it("turns the page light and remembers it", async () => {
    render(<ThemeChoice theme="dark" />)

    await userEvent.click(button(headerCopy.themeLight))

    expect(html.getAttribute("data-theme")).toBe("light")
    expect(document.cookie).toContain("theme=light")
  })

  it("hands the page back to the system and forgets the choice", async () => {
    html.setAttribute("data-theme", "dark")
    document.cookie = "theme=dark; Path=/"
    render(<ThemeChoice theme="dark" />)

    await userEvent.click(button(headerCopy.themeSystem))

    expect(html.hasAttribute("data-theme")).toBe(false)
    expect(document.cookie).not.toContain("theme=")
    expect(pressed(headerCopy.themeSystem)).toBe("true")
  })

  it("reports each choice, the system as none", async () => {
    const onChoose = vi.fn()
    render(<ThemeChoice theme={null} onChoose={onChoose} />)

    await userEvent.click(button(headerCopy.themeDark))
    await userEvent.click(button(headerCopy.themeSystem))

    expect(onChoose.mock.calls).toEqual([["dark"], [null]])
  })
})
