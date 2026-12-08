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
    _key: "sim",
    title: "👍 Apenas SIM é SIM 👍",
    body: paragraph("Essa é nossa regra de ouro do rolê."),
    highlight: {
      title: "👀 Olhar tira pedaço, sim! 👀",
      body: paragraph("Ser encarade pode ser muito ruim."),
    },
  },
  {
    _key: "celular",
    title: "📸 Sem celular e sem fotos 📸",
    body: paragraph("Usar o celular é expressamente proibido."),
    highlight: null,
  },
]

const callouts: Rule[] = [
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
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2)
  })

  it("shows a subtitle the Editor wrote without a title", () => {
    renderWithRouter(
      <RulesPart title={null} subtitle="Para todo mundo" rules={rules} />,
    )

    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument()
    expect(screen.getByText("Para todo mundo")).toBeInTheDocument()
  })

  it("shows every rule's title and text, in order", () => {
    renderWithRouter(<RulesPart title="Regras Gerais" rules={rules} />)

    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["👍 Apenas SIM é SIM 👍", "📸 Sem celular e sem fotos 📸"])
    expect(
      screen.getByText("Usar o celular é expressamente proibido."),
    ).toBeInTheDocument()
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

  it("shows a rule's highlight in a red callout, titled under the rule", () => {
    renderWithRouter(<RulesPart title="Regras Gerais" rules={rules} />)

    const callout = screen.getByRole("note")
    expect(callout).toHaveClass("border-red", "bg-red/10")
    expect(callout).toHaveTextContent("Ser encarade pode ser muito ruim.")
    expect(
      screen.getByRole("heading", {
        level: 4,
        name: "👀 Olhar tira pedaço, sim! 👀",
      }),
    ).toBeInTheDocument()
  })

  it("shows each Callout in its colour, titled under the part", () => {
    renderWithRouter(<RulesPart title="Regras Gerais" rules={callouts} />)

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

  it("keeps a rule not yet converted beside the Callouts", () => {
    renderWithRouter(
      <RulesPart title="Regras Gerais" rules={[callouts[0], rules[1]]} />,
    )

    expect(screen.getAllByRole("note")).toHaveLength(1)
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Apenas SIM é SIM", "📸 Sem celular e sem fotos 📸"])
  })
})
