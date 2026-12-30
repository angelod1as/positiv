import { describe, expect, it } from "vitest"
import { pageSectionDocumentSchema } from "~/business/cms/page.schema"
import { sections } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { Prose } from "./prose"

const content = (() => {
  const parsed = pageSectionDocumentSchema.parse(sections.richTextSection)
  if (parsed._type !== "richTextSection") throw new Error("Not rich text")
  return parsed
})()

describe("Prose", () => {
  it("renders the Editor's title over the text", () => {
    renderWithRouter(<Prose content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Código de conduta" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Não é não.")).toBeInTheDocument()
  })

  it("keeps the text at a reading width, about 65 characters", () => {
    renderWithRouter(<Prose content={content} />)

    expect(screen.getByTestId("prose-body")).toHaveClass("max-w-prose")
  })

  it("renders the text alone when the Editor gave no title", () => {
    renderWithRouter(<Prose content={{ ...content, title: null }} />)

    expect(
      screen.queryByRole("heading", { name: "Código de conduta" }),
    ).not.toBeInTheDocument()
    expect(screen.getByText("Não é não.")).toBeInTheDocument()
  })
})
