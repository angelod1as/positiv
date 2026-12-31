import { describe, expect, it } from "vitest"
import { pageSectionDocumentSchema } from "~/business/cms/page.schema"
import { sections } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { Note, NoteSection } from "./note"

const content = (() => {
  const parsed = pageSectionDocumentSchema.parse(sections.callout)
  if (parsed._type !== "callout") throw new Error("Not a callout")
  return parsed
})()

describe("Note", () => {
  it("renders the Callout as a note with its emoji, title and text", () => {
    renderWithRouter(<Note content={content} />)

    const note = screen.getByRole("note")
    expect(note).toHaveTextContent("📣")
    expect(
      screen.getByRole("heading", { level: 2, name: "Inscrições abertas" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Garanta sua vaga até sexta.")).toBeInTheDocument()
  })

  it("draws every colour the same, on the card colour with a strip of the texture", () => {
    const { container } = renderWithRouter(
      <>
        <Note content={content} />
        <Note content={{ ...content, color: "neutral" }} />
      </>,
    )

    const [purple, neutral] = screen.getAllByRole("note")
    expect(purple.className).toBe(neutral.className)
    expect(purple).toHaveClass("bg-card")
    expect(container.querySelectorAll(".bg-malha")).toHaveLength(2)
  })

  it("takes the heading level it is given", () => {
    renderWithRouter(<Note content={content} headingLevel={3} />)

    expect(
      screen.getByRole("heading", { level: 3, name: "Inscrições abertas" }),
    ).toBeInTheDocument()
  })

  it("renders only the text when the Callout has no title or emoji", () => {
    renderWithRouter(
      <Note content={{ ...content, title: null, emoji: null }} />,
    )

    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
    expect(screen.getByRole("note")).not.toHaveTextContent("📣")
  })
})

describe("NoteSection", () => {
  it("drops its top space right after another Callout, so they read as one group", () => {
    const { container } = renderWithRouter(
      <NoteSection content={content} followsCallout />,
    )

    expect(container.querySelector("section")).toHaveClass("pt-0")
  })
})
