import { describe, expect, it } from "vitest"
import type {
  SectionPortableText,
  TextButton,
} from "~/business/cms/content.schema"
import { renderWithRouter, screen } from "~/test/test-utils"
import { LongRichText } from "./rich-text"

type Item = SectionPortableText[number]

const paragraph = (key: string, text: string): Item => ({
  _type: "block",
  _key: key,
  style: "normal",
  markDefs: [],
  children: [{ _type: "span", _key: `${key}-s`, text, marks: [] }],
})

const button = (
  key: string,
  label: string,
  fields: Partial<Pick<TextButton, "href" | "style">> = {},
): TextButton => ({
  _type: "textButton",
  _key: key,
  label,
  href: "/eventos",
  style: "primary",
  ...fields,
})

const rowOf = (name: string) =>
  screen.getByRole("link", { name }).parentElement

describe("a Botão in a text", () => {
  it("leads to a Page of the site in the same tab", () => {
    renderWithRouter(<LongRichText value={[button("b", "Ver eventos")]} />)

    const link = screen.getByRole("link", { name: "Ver eventos" })
    expect(link).toHaveAttribute("href", "/eventos")
    expect(link).not.toHaveAttribute("target")
  })

  it("opens an address outside the site in a new tab", () => {
    renderWithRouter(
      <LongRichText
        value={[
          button("b", "Instagram", {
            href: "https://instagram.com/positivparty",
          }),
        ]}
      />,
    )

    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "target",
      "_blank",
    )
  })

  it("is not underlined as a link in the text is", () => {
    renderWithRouter(<LongRichText value={[button("b", "Ver eventos")]} />)

    expect(screen.getByRole("link", { name: "Ver eventos" })).not.toHaveClass(
      "underline",
    )
  })

  it("is filled in the Principal style and outlined in the Secundário", () => {
    renderWithRouter(
      <LongRichText
        value={[
          button("p", "Principal"),
          paragraph("t", "Texto"),
          button("s", "Secundário", { style: "secondary" }),
        ]}
      />,
    )

    const primary = screen.getByRole("link", { name: "Principal" })
    const secondary = screen.getByRole("link", { name: "Secundário" })
    expect(primary.className).toMatch(/\bbg-/)
    expect(primary).not.toHaveClass("border-2")
    expect(secondary.className).not.toMatch(/(^|\s)bg-/)
    expect(secondary).toHaveClass("border-2")
  })

  it("sits side by side with the buttons right before or after it", () => {
    renderWithRouter(
      <LongRichText
        value={[
          paragraph("t1", "Antes"),
          button("a", "Primeiro"),
          button("b", "Segundo", { style: "secondary" }),
          paragraph("t2", "Depois"),
          button("c", "Terceiro"),
        ]}
      />,
    )

    expect(rowOf("Primeiro")).toBe(rowOf("Segundo"))
    expect(rowOf("Terceiro")).not.toBe(rowOf("Primeiro"))
  })

  it("drops to the foot of the block when it ends the text", () => {
    renderWithRouter(
      <LongRichText
        value={[
          button("a", "No meio"),
          paragraph("t", "Texto"),
          button("b", "No fim"),
          button("c", "Também no fim"),
        ]}
      />,
    )

    expect(rowOf("No fim")).toHaveClass("mt-auto")
    expect(rowOf("Também no fim")).toBe(rowOf("No fim"))
    expect(rowOf("No meio")).not.toHaveClass("mt-auto")
  })

  it("keeps the text around it in order", () => {
    const { container } = renderWithRouter(
      <LongRichText
        value={[
          paragraph("t1", "Antes"),
          button("a", "Botão"),
          paragraph("t2", "Depois"),
        ]}
      />,
    )

    expect(container).toHaveTextContent(/^AntesBotãoDepois$/)
  })
})
