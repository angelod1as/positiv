import { describe, expect, it } from "vitest"
import type { Rule } from "~/business/cms/rules.schema"
import { renderWithRouter, screen } from "~/test/test-utils"
import { RulesPart } from "./rules-part"

const paragraph = (text: string) => [
  {
    _type: "block" as const,
    _key: text,
    style: "normal" as const,
    markDefs: [],
    children: [{ _type: "span" as const, _key: "s", text, marks: [] }],
  },
]

const rules: Rule[] = [
  {
    _type: "callout",
    _key: "sim",
    emoji: "👍",
    title: "Apenas SIM é SIM",
    body: paragraph("Essa é nossa regra de ouro do rolê."),
    color: "neutral",
  },
  {
    _type: "callout",
    _key: "celular",
    emoji: null,
    title: null,
    body: paragraph("Usar o celular é expressamente proibido."),
    color: "yellow",
  },
]

describe("RulesPart", () => {
  it("shows the title and the subtitle the Editor wrote above the rules", () => {
    renderWithRouter(
      <RulesPart title="Acordos" subtitle="Para todo mundo" rules={rules} />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "Acordos" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Para todo mundo")).toBeInTheDocument()
  })

  it("shows the rules without a heading when the Editor left the title out", () => {
    renderWithRouter(
      <RulesPart title={null} subtitle={null} rules={rules} />,
    )

    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument()
    expect(screen.getAllByRole("note")).toHaveLength(2)
  })

  it("shows a subtitle the Editor wrote without a title", () => {
    renderWithRouter(
      <RulesPart title={null} subtitle="Para todo mundo" rules={rules} />,
    )

    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument()
    expect(screen.getByText("Para todo mundo")).toBeInTheDocument()
  })

  it("separates the rules with space only, drawing no line", () => {
    const { container } = renderWithRouter(
      <RulesPart title="Regras Gerais" rules={rules} />,
    )

    expect(
      container.querySelectorAll('[data-slot="separator-root"]'),
    ).toHaveLength(0)
    expect(
      screen.getByRole("heading", { level: 2, name: "Regras Gerais" }),
    ).toHaveClass("border-b-0")
  })

  it("shows each Callout in its colour, titled under the part", () => {
    renderWithRouter(<RulesPart title="Regras Gerais" rules={rules} />)

    const [sim, celular] = screen.getAllByRole("note")
    expect(sim).toHaveClass("border-border", "bg-muted/40")
    expect(sim).toHaveTextContent("👍Apenas SIM é SIM")
    expect(celular).toHaveClass("border-yellow", "bg-yellow/10")
    expect(celular).toHaveTextContent("Usar o celular é expressamente proibido.")
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Apenas SIM é SIM"])
  })
})
