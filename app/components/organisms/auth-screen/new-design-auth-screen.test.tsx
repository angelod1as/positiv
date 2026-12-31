import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { NewDesignAuthScreen } from "./new-design-auth-screen"

describe("NewDesignAuthScreen", () => {
  it("names the screen with its one heading", () => {
    render(<NewDesignAuthScreen title="Entrar">corpo</NewDesignAuthScreen>)

    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    ).toBeInTheDocument()
  })

  it("holds the body in an outlined card", () => {
    render(
      <NewDesignAuthScreen title="Entrar">
        <p>o formulário</p>
      </NewDesignAuthScreen>,
    )

    expect(screen.getByText("o formulário").parentElement).toHaveClass(
      "rounded-card",
      "border-ink",
    )
  })

  it("shows the intro above and the links below, links bold in ink", () => {
    render(
      <NewDesignAuthScreen
        title="Entrar"
        intro={<p>Bem-vinda de volta</p>}
        footer={
          <p>
            <a href="/entrar/esqueci">Esqueci a senha</a>
          </p>
        }
      >
        corpo
      </NewDesignAuthScreen>,
    )

    expect(screen.getByText("Bem-vinda de volta")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Esqueci a senha" }).closest("div"),
    ).toHaveClass("[&_:is(p,li)_a]:font-bold", "[&_:is(p,li)_a]:text-ink")
  })

  it("leaves a link drawn as a button its own colors", () => {
    render(
      <NewDesignAuthScreen title="Entrar">
        <a href="/" className="bg-ink text-bg">
          Voltar
        </a>
      </NewDesignAuthScreen>,
    )

    expect(screen.getByRole("link", { name: "Voltar" }).parentElement).not.toHaveClass(
      "[&_a]:text-ink",
    )
  })

  it("leaves out the intro and the links when there are none", () => {
    const { container } = render(
      <NewDesignAuthScreen title="Entrar">corpo</NewDesignAuthScreen>,
    )

    expect(container.querySelectorAll("section > *")).toHaveLength(2)
  })
})
