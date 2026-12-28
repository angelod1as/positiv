import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { LikertAnsweredStatement } from "./likert-answered-statement"

const renderStatement = (comment: string | null) =>
  render(
    <ol>
      <LikertAnsweredStatement
        number={3}
        statementText="Sinto ciúme e sei conversar sobre isso."
        answer={4}
        comment={comment}
        commentLabel="Comentário"
      />
    </ol>,
  )

describe("LikertAnsweredStatement", () => {
  it("shows the statement with its answer on the colour scale", () => {
    renderStatement(null)

    const item = screen.getByRole("listitem")
    expect(item).toHaveTextContent("Sinto ciúme e sei conversar sobre isso.")
    expect(screen.getByText("Concordo").dataset.side).toBe("agree")
  })

  it("numbers the statement", () => {
    renderStatement(null)

    expect(screen.getByText("3")).toBeVisible()
  })

  it("closes the card with the scale, below the comment", () => {
    renderStatement("Depende do dia.")

    expect(
      screen
        .getByText("Depende do dia.")
        .compareDocumentPosition(screen.getByText("Concordo")),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it("shows the comment, named for screen readers", () => {
    renderStatement("Depende do dia.")

    expect(screen.getByText("Depende do dia.")).toBeVisible()
    expect(screen.getByText("Comentário")).toHaveClass("sr-only")
  })

  it("shows nothing in place of a missing comment", () => {
    renderStatement(null)

    expect(screen.queryByText("Comentário")).not.toBeInTheDocument()
    expect(screen.getByRole("listitem")).not.toHaveTextContent("—")
  })

  it("places an action beside the statement, inside the card", () => {
    render(
      <ol>
        <LikertAnsweredStatement
          number={1}
          statementText="Sinto ciúme e sei conversar sobre isso."
          answer={4}
          comment={null}
          commentLabel="Comentário"
          action={<button type="button">Editar</button>}
        />
      </ol>,
    )

    expect(screen.getByRole("listitem")).toContainElement(
      screen.getByRole("button", { name: "Editar" }),
    )
  })
})

describe("LikertAnsweredStatement in Umami's replays", () => {
  it("keeps the answer and the comment out of the replay, the statement in", () => {
    renderStatement("Depende da pessoa.")

    expect(
      screen.getByText("Concordo").closest("[data-umami-block]"),
    ).not.toBeNull()
    expect(
      screen.getByText("Depende da pessoa.").closest("[data-umami-block]"),
    ).not.toBeNull()
    expect(
      screen
        .getByText("Sinto ciúme e sei conversar sobre isso.")
        .closest("[data-umami-block]"),
    ).toBeNull()
  })
})
