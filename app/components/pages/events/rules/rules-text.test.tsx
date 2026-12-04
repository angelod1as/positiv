import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { rulesSystemCopy } from "~/copy/system/rules"
import { rulesFixture } from "~/test/rules-documents"
import { renderWithRouter } from "~/test/test-utils"
import { RulesText } from "./rules-text"

describe("RulesText", () => {
  it("renders no accidental code blocks", () => {
    const { container } = renderWithRouter(<RulesText rules={rulesFixture} />)

    expect(container.querySelector("pre")).toBeNull()
  })

  it("shows Regras Gerais, Acordos and Regras Privadas, in that order", () => {
    renderWithRouter(<RulesText rules={rulesFixture} />)

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Regras Gerais", "Acordos", "Regras Privadas"])
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "👍 Apenas SIM é SIM 👍",
      "⏰ Pontualidade 🕐",
      "🥡 A Positiv não é marmitaria 🥡",
    ])
  })

  it("leaves out a part with no rules", () => {
    renderWithRouter(
      <RulesText rules={{ ...rulesFixture, privateRules: [] }} />,
    )

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Regras Gerais", "Acordos"])
  })

  it("keeps the introduction and says the rules are missing without them", () => {
    renderWithRouter(<RulesText rules={null} />)

    expect(
      screen.getByRole("heading", { level: 1, name: rulesSystemCopy.rulesTitle }),
    ).toBeInTheDocument()
    expect(screen.getByText(rulesSystemCopy.rulesUnavailable)).toBeInTheDocument()
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument()
  })
})
