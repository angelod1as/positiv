import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import { likertSystemCopy } from "~/copy/system/likert"
import { LikertHistory } from "./likert-history"

const text = fallbackSystemCopy(likertSystemCopyPage)

const renderHistory = (
  props: Partial<Parameters<typeof LikertHistory>[0]> = {},
) =>
  render(
    <MemoryRouter>
      <LikertHistory submissions={[]} text={text} justSent={false} {...props} />
    </MemoryRouter>,
  )

describe("LikertHistory", () => {
  it("shows the texts published in the Studio", () => {
    renderHistory({
      text: {
        ...text,
        historyIntro: { format: "plain", text: "Lemos tudo com carinho." },
        empty: { format: "plain", text: "Nada por aqui ainda." },
      },
    })

    expect(screen.getByText("Lemos tudo com carinho.")).toBeVisible()
    expect(screen.getByText("Nada por aqui ainda.")).toBeVisible()
  })

  it("titles the section with the text published in the Studio", () => {
    renderHistory({
      text: { ...text, title: { format: "plain", text: "Sua escala" } },
    })

    expect(
      screen.getByRole("heading", { level: 2, name: "Sua escala" }),
    ).toBeVisible()
  })

  it("confirms the answers just sent", () => {
    renderHistory({
      submissions: [{ id: "a", submittedAt: "2026-12-01T17:15:00.000Z" }],
      justSent: true,
    })

    expect(screen.getByRole("status")).toHaveTextContent(likertSystemCopy.sent)
  })

  it("confirms nothing when nobody just sent answers", () => {
    renderHistory({
      submissions: [{ id: "a", submittedAt: "2026-12-01T17:15:00.000Z" }],
    })

    expect(screen.queryByText(likertSystemCopy.sent)).toBeNull()
  })

  it("invites someone who never answered to answer", () => {
    renderHistory()

    expect(
      screen.getByText("Você ainda não respondeu a escala."),
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Responder" })).toHaveAttribute(
      "href",
      "/conta/escala/responder",
    )
  })

  it("lists each submission by date, linking to it, and offers to answer again", () => {
    renderHistory({
      submissions: [
        { id: "b", submittedAt: "2026-11-18T17:00:00.000Z" },
        { id: "a", submittedAt: "2026-11-01T13:30:00.000Z" },
      ],
    })

    const links = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.match(/\/conta\/escala\/[ab]$/))
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/conta/escala/b",
      "/conta/escala/a",
    ])
    expect(links[0]).toHaveTextContent("18 de novembro de 2026")
    expect(
      screen.getByRole("link", { name: "Responder de novo" }),
    ).toHaveAttribute("href", "/conta/escala/responder")
  })
})
