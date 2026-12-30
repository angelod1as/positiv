import { describe, expect, it } from "vitest"
import { portableTextSchema } from "~/business/cms/content.schema"
import { paragraph } from "~/test/page-documents"
import { renderWithRouter, screen } from "~/test/test-utils"
import { PageIntro } from "./page-intro"

describe("PageIntro", () => {
  it("opens a Title Page with its title and the Editor's introduction", () => {
    renderWithRouter(
      <PageIntro
        content={{
          _type: "pageTitle",
          title: "Sobre a Positiv",
          intro: "Uma página com só um título.",
        }}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 1, name: "Sobre a Positiv" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Uma página com só um título.")).toHaveClass(
      "max-w-prose",
    )
  })

  it("leaves the introduction out when the Editor wrote none", () => {
    const { container } = renderWithRouter(
      <PageIntro
        content={{ _type: "pageTitle", title: "Sobre a Positiv", intro: null }}
      />,
    )

    expect(container.querySelector("p")).toBeNull()
  })

  it("opens a Hero Page with its subtitle, a strip of the texture over the title", () => {
    renderWithRouter(
      <PageIntro
        content={{
          _type: "pageHero",
          title: "Quem faz a Positiv",
          subtitle: portableTextSchema.parse(
            paragraph("Uma página aninhada com Destaque."),
          ),
        }}
      />,
    )

    expect(
      screen.getByText("Uma página aninhada com Destaque."),
    ).toBeInTheDocument()
    expect(screen.getByTestId("page-intro-strip")).toHaveClass("bg-malha")
  })

  it("keeps the title in the text colour, never a gradient", () => {
    renderWithRouter(
      <PageIntro
        content={{
          _type: "pageHero",
          title: "Quem faz a Positiv",
          subtitle: portableTextSchema.parse(paragraph("Destaque.")),
        }}
      />,
    )

    expect(screen.getByRole("heading", { level: 1 }).className).not.toMatch(
      /bg-clip-text|text-transparent/,
    )
  })
})
