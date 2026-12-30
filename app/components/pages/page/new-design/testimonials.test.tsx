import { describe, expect, it } from "vitest"
import { renderWithRouter, screen, within } from "~/test/test-utils"
import { Testimonials } from "./testimonials"

const content = {
  title: "Quem vai, nunca esquece",
  subtitle: "Experiências reais.",
  quotes: [
    { _key: "q0", author: "A., 32", quote: "Foi libertador." },
    { _key: "q1", author: "C., 40", quote: "Superou as expectativas." },
  ],
}

describe("Testimonials", () => {
  it("renders the Editor's title and subtitle", () => {
    renderWithRouter(<Testimonials content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Quem vai, nunca esquece" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Experiências reais.")).toBeInTheDocument()
  })

  it("quotes each person, signed with their initial and age", () => {
    renderWithRouter(<Testimonials content={content} />)

    const [first] = screen.getAllByRole("figure")
    expect(within(first).getByText("Foi libertador.").closest("blockquote")).not.toBeNull()
    expect(first.querySelector("figcaption")).toHaveTextContent("A., 32")
  })

  it("draws no avatar", () => {
    renderWithRouter(<Testimonials content={content} />)

    expect(screen.queryByRole("img")).not.toBeInTheDocument()
  })
})
