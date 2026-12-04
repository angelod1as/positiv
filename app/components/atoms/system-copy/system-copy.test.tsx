import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { SystemCopy } from "./system-copy"

const blocks = [
  {
    _type: "block" as const,
    _key: "b0",
    style: "normal" as const,
    markDefs: [],
    children: [
      { _type: "span" as const, _key: "s0", text: "Oi, ", marks: [] },
      { _type: "span" as const, _key: "s1", text: "{{nome}}", marks: ["strong"] },
    ],
  },
]

const renderCopy = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>)

describe("SystemCopy", () => {
  it("renders plain text as a paragraph, never as Markdown", () => {
    const { container } = renderCopy(
      <SystemCopy value={{ format: "plain", text: "Leia **já**." }} />,
    )

    expect(container.querySelector("p")).toHaveTextContent("Leia **já**.")
    expect(container.querySelector("strong")).toBeNull()
  })

  it("renders plain text inline without a paragraph", () => {
    const { container } = renderCopy(
      <span>
        <SystemCopy inline value={{ format: "plain", text: "Só texto." }} />
      </span>,
    )

    expect(container.querySelector("p")).toBeNull()
    expect(screen.getByText("Só texto.")).toBeInTheDocument()
  })

  it("renders the code's Markdown fallback with its formatting", () => {
    const { container } = renderCopy(
      <SystemCopy value={{ format: "markdown", text: "Leia **já**." }} />,
    )

    expect(container.querySelector("strong")).toHaveTextContent("já")
  })

  it("renders a published long text with its headings and lists", () => {
    const { container } = renderCopy(
      <SystemCopy
        value={{
          format: "longBlocks",
          blocks: [
            {
              _type: "block",
              _key: "h",
              style: "h2",
              markDefs: [],
              children: [{ _type: "span", _key: "s", text: "Reembolso" }],
            },
            {
              _type: "block",
              _key: "l",
              style: "normal",
              listItem: "bullet",
              level: 1,
              markDefs: [],
              children: [{ _type: "span", _key: "s", text: "Metade" }],
            },
          ],
        }}
      />,
    )

    expect(container.querySelector("h2")).toHaveTextContent("Reembolso")
    expect(container.querySelector("li")).toHaveTextContent("Metade")
    // Bare, like the Markdown fallback's: the page's layout draws the markers.
    expect(container.querySelector("ul")).not.toHaveAttribute("class")
  })

  it("renders published rich text and fills its variables", () => {
    const { container } = renderCopy(
      <SystemCopy
        value={{ format: "blocks", blocks }}
        values={{ nome: "Ana" }}
      />,
    )

    expect(container.querySelector("p")).toHaveTextContent("Oi, Ana")
    expect(container.querySelector("strong")).toHaveTextContent("Ana")
  })
})
