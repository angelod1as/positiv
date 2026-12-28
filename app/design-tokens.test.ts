import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// The new design's colors live in app.css, each one as light-dark(light, dark)
// under the new-design attribute. This reads them from the stylesheet itself,
// so a color changed there is checked here: every text and background pair the
// design system allows passes WCAG AA, in light and in dark.
const css = readFileSync(join(__dirname, "app.css"), "utf8")

function newDesignBlock(): string {
  const start = css.indexOf('[data-design="new"] {')
  if (start === -1) throw new Error("No new-design block in app.css")
  return css.slice(start, css.indexOf("\n}", start))
}

type Mode = "light" | "dark"

function token(name: string, mode: Mode): string {
  const match = newDesignBlock().match(
    new RegExp(`--${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`),
  )
  if (!match) throw new Error(`No light-dark() color for --${name}`)
  return mode === "light" ? match[1] : match[2]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const TEXT = 4.5
// Focus rings and field borders: WCAG's 3:1 for non-text contrast.
const NON_TEXT = 3

const pairs: Array<[foreground: string, background: string, minimum: number]> = [
  ["ink", "bg", TEXT],
  ["ink", "card", TEXT],
  ["soft", "bg", TEXT],
  ["soft", "card", TEXT],
  ["danger", "bg", TEXT],
  ["danger", "card", TEXT],
  // The filled button: page color on ink, and on the accent when hovered.
  ["bg", "ink", TEXT],
  ["on-acc", "acc", TEXT],
  // The accent is meant for rings and hover fills, but held to the text
  // threshold so a hovered link in it stays readable.
  ["acc", "bg", TEXT],
  ["acc", "card", TEXT],
  ["line", "bg", NON_TEXT],
  ["line", "card", NON_TEXT],
]

describe("new design colors", () => {
  describe.each<Mode>(["light", "dark"])("in %s", (mode) => {
    it.each(pairs)("--%s on --%s passes", (foreground, background, minimum) => {
      expect(
        contrast(token(foreground, mode), token(background, mode)),
      ).toBeGreaterThanOrEqual(minimum)
    })
  })

  it("draws dark on its own, not as the light colors inverted", () => {
    const names = ["bg", "ink", "soft", "card", "acc", "danger"]
    const inverted = names.filter((name) => {
      const light = token(name, "light")
      const flipped = `#${(0xffffff ^ parseInt(light.slice(1), 16))
        .toString(16)
        .padStart(6, "0")}`
      return token(name, "dark") === flipped
    })

    expect(inverted).toEqual([])
  })
})
