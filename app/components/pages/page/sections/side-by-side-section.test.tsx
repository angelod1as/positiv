import { describe, expect, it } from "vitest"
import {
  type PageSection,
  pageSectionDocumentSchema,
} from "~/business/cms/page.schema"
import { sections } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { SideBySideSection } from "./side-by-side-section"

type Content = Extract<PageSection, { _type: "sideBySide" }>

const sideBySide = (fields: Record<string, unknown> = {}) => {
  const parsed = pageSectionDocumentSchema.parse({
    ...sections.sideBySide,
    ...fields,
  })
  if (parsed._type !== "sideBySide") throw new Error("Not a sideBySide")
  return parsed satisfies Content
}

const items = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    ...sections.callout,
    _key: `item-${index}`,
    title: `Bloco ${index + 1}`,
  }))

describe("SideBySideSection", () => {
  it("renders the section title above every callout", () => {
    renderWithRouter(<SideBySideSection content={sideBySide()} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Antes de ir" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 3, name: "Ingresso" }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("note")).toHaveLength(2)
  })

  it("lifts the callout titles to level 2 when there is no section title", () => {
    renderWithRouter(
      <SideBySideSection
        content={sideBySide({ title: null, items: items(2) })}
      />,
    )

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Bloco 1", "Bloco 2"])
  })

  // The grid has 24 columns from a tablet up, so a row of 4, 3, 2 or 1 splits
  // it evenly and a shorter row can start where it sits centred.
  const placement = (prefix: string) =>
    screen.getAllByRole("listitem").map((item) => {
      const classOf = (kind: string) => {
        const pattern = new RegExp(`^${prefix}col-${kind}-(\\d+)$`)
        const match = [...item.classList]
          .map((name) => pattern.exec(name))
          .find(Boolean)
        return match ? Number(match[1]) : null
      }
      return { span: classOf("span"), start: classOf("start") }
    })

  const expectRows = (prefix: string, rows: number[]) => {
    const widest = Math.max(...rows)
    const span = 24 / widest
    expect(placement(prefix)).toEqual(
      rows.flatMap((size) =>
        Array.from({ length: size }, (_, index) => ({
          span,
          start:
            index === 0 && size < widest ? (24 - size * span) / 2 + 1 : null,
        })),
      ),
    )
  }

  it("stacks every callout on a phone and uses 24 columns from a tablet up", () => {
    renderWithRouter(
      <SideBySideSection content={sideBySide({ items: items(6) })} />,
    )

    expect(screen.getByRole("list")).toHaveClass("grid-cols-1", "sm:grid-cols-24")
  })

  it("centres the short rows of seven callouts with literal classes", () => {
    renderWithRouter(
      <SideBySideSection content={sideBySide({ items: items(7) })} />,
    )

    const listItems = screen.getAllByRole("listitem")
    expect(listItems[4]).toHaveClass("lg:col-span-6", "lg:col-start-4")
    expect(listItems[3]).toHaveClass(
      "sm:max-lg:col-span-8",
      "sm:max-lg:col-start-5",
    )
    expect(listItems[5]).toHaveClass("sm:max-lg:col-start-5")
  })

  it.each([
    [2, [2]],
    [3, [3]],
    [4, [4]],
    [5, [3, 2]],
    [6, [3, 3]],
    [7, [4, 3]],
    [8, [4, 4]],
    [9, [3, 3, 3]],
    [10, [4, 3, 3]],
    [12, [4, 4, 4]],
  ])(
    "spreads %s callouts evenly, at most four a row, on a wide screen",
    (count, rows) => {
      renderWithRouter(
        <SideBySideSection content={sideBySide({ items: items(count) })} />,
      )

      expectRows("lg:", rows)
    },
  )

  it.each([
    [2, [2]],
    [3, [3]],
    [4, [2, 2]],
    [5, [3, 2]],
    [6, [3, 3]],
    [7, [3, 2, 2]],
    [8, [3, 3, 2]],
    [10, [3, 3, 2, 2]],
    [11, [3, 3, 3, 2]],
  ])(
    "spreads %s callouts evenly, at most three a row, on a tablet",
    (count, rows) => {
      renderWithRouter(
        <SideBySideSection content={sideBySide({ items: items(count) })} />,
      )

      expectRows("sm:max-lg:", rows)
    },
  )
})
