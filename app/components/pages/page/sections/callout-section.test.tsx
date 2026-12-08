import { describe, expect, it } from "vitest"
import {
  type PageSection,
  pageSectionDocumentSchema,
} from "~/business/cms/page.schema"
import { paragraph, sections } from "~/test/page-documents"
import { renderWithRouter, screen, within } from "~/test/test-utils"
import { CalloutSection } from "./callout-section"

type Content = Extract<PageSection, { _type: "callout" }>

const callout = (fields: Record<string, unknown> = {}) => {
  const parsed = pageSectionDocumentSchema.parse({
    ...sections.callout,
    ...fields,
  })
  if (parsed._type !== "callout") throw new Error("Not a callout")
  return parsed satisfies Content
}

describe("CalloutSection", () => {
  it("renders the emoji before the title, then the text", () => {
    renderWithRouter(<CalloutSection content={callout()} />)

    const note = screen.getByRole("note")
    const heading = within(note).getByRole("heading", {
      level: 2,
      name: "Inscrições abertas",
    })
    expect(heading.textContent).toBe("Inscrições abertas")
    expect(heading.previousElementSibling).toHaveTextContent("📣")
    expect(within(note).getByText("Garanta sua vaga até sexta.")).toBeVisible()
  })

  it("keeps the emoji out of the title's accessible name", () => {
    renderWithRouter(<CalloutSection content={callout()} />)

    expect(screen.getByText("📣")).toHaveAttribute("aria-hidden", "true")
  })

  it("puts the emoji before the text when there is no title", () => {
    renderWithRouter(<CalloutSection content={callout({ title: null })} />)

    const note = screen.getByRole("note")
    expect(within(note).queryByRole("heading")).toBeNull()
    expect(note.textContent).toBe("📣Garanta sua vaga até sexta.")
  })

  it("renders the text alone", () => {
    renderWithRouter(
      <CalloutSection content={callout({ title: null, emoji: null })} />,
    )

    expect(screen.getByRole("note").textContent).toBe(
      "Garanta sua vaga até sexta.",
    )
  })

  it("renders a list in the text", () => {
    renderWithRouter(
      <CalloutSection
        content={callout({
          body: [
            { ...paragraph("Leve documento")[0], listItem: "bullet", level: 1 },
          ],
        })}
      />,
    )

    expect(
      within(screen.getByRole("list")).getByRole("listitem"),
    ).toHaveTextContent("Leve documento")
  })

  it.each([
    ["purple", "border-purple", "bg-purple/10"],
    ["blue", "border-blue", "bg-blue/10"],
    ["green", "border-green", "bg-green/10"],
    ["lightgreen", "border-lightgreen", "bg-lightgreen/10"],
    ["yellow", "border-yellow", "bg-yellow/10"],
    ["red", "border-red", "bg-red/10"],
    ["neutral", "border-border", "bg-muted/40"],
  ])("draws the %s colour", (color, border, tint) => {
    renderWithRouter(<CalloutSection content={callout({ color })} />)

    expect(screen.getByRole("note")).toHaveClass(border, tint)
  })

  it("drops the bottom border every level-2 heading gets on the site", () => {
    renderWithRouter(<CalloutSection content={callout()} />)

    expect(screen.getByRole("heading", { level: 2 })).toHaveClass(
      "border-0",
      "pb-0",
    )
  })

  it("keeps its top padding unless it follows another Callout", () => {
    const { rerender } = renderWithRouter(
      <CalloutSection content={callout()} />,
    )
    expect(screen.getByRole("note").closest("section")).not.toHaveClass("pt-0")

    rerender(<CalloutSection content={callout()} followsCallout />)
    expect(screen.getByRole("note").closest("section")).toHaveClass("pt-0")
  })

  it("lets a heading level come from where the callout sits", () => {
    renderWithRouter(
      <CalloutSection content={callout()} headingLevel={3} />,
    )

    expect(
      screen.getByRole("heading", { level: 3, name: "Inscrições abertas" }),
    ).toBeInTheDocument()
  })
})

describe("Callout paragraph spacing", () => {
  it("spaces paragraphs twice as far apart as before", () => {
    renderWithRouter(<CalloutSection content={callout()} />)

    expect(
      screen.getByText("Garanta sua vaga até sexta.").closest("p")
        ?.parentElement,
    ).toHaveClass("gap-4")
  })

  it.each([
    ["with a title", {}],
    ["with only an emoji", { title: null }],
    ["alone", { title: null, emoji: null }],
  ])(
    "stretches its text %s, so a closing button reaches the foot",
    (_, fields) => {
      renderWithRouter(
        <CalloutSection
          content={callout({
            ...fields,
            body: [
              ...sections.callout.body,
              {
                _type: "textButton",
                _key: "b",
                label: "Inscreva-se",
                page: { address: "/eventos" },
                style: "primary",
              },
            ],
          })}
        />,
      )

      const note = screen.getByRole("note")
      let row = screen.getByRole("link", { name: "Inscreva-se" }).parentElement
      expect(row).toHaveClass("mt-auto")
      while (row?.parentElement && row.parentElement !== note) {
        row = row.parentElement
        expect(row).toHaveClass("flex-1")
      }
    },
  )
})
