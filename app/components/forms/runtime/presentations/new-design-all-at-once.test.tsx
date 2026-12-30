import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { formRuntimeCopy } from "~/copy/forms"
import { zod } from "~/lib/helpers/zod"
import type { Flow } from "../flow.types"
import { FormRunner } from "../form-runner"
import { renderNewDesignQuestion } from "../new-design-render-question"
import type { Question } from "../question.types"
import { NewDesignAllAtOnce } from "./new-design-all-at-once"

const questions: Question[] = [
  {
    id: "email",
    prompt: "E-mail",
    help: "O mesmo do cadastro",
    input: { kind: "email", placeholder: "voce@exemplo.com" },
    schema: zod.string().email("Escreva um e-mail válido"),
  },
  {
    id: "password",
    prompt: "Senha",
    input: { kind: "password", autoComplete: "current-password" },
    schema: zod.string().min(8, "Use pelo menos 8 caracteres"),
  },
  {
    id: "over18",
    prompt: "Tenho mais de 18 anos",
    input: { kind: "boolean" },
    schema: zod.preprocess(
      (value) => value ?? false,
      zod.boolean().refine((value) => value, {
        message: "Só para maiores de 18",
      }),
    ),
  },
]

const flow: Flow = {
  start: "tudo",
  steps: { tudo: { kind: "screen", ids: ["email", "password", "over18"] } },
  next: () => "done",
}

const renderScreen = (onDone = vi.fn()) =>
  render(
    <FormRunner
      onDone={onDone}
      questions={questions}
      flow={flow}
      presentation={NewDesignAllAtOnce}
      renderQuestion={renderNewDesignQuestion}
      continueLabel="Entrar"
    />,
  )

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Entrar" }))

describe("NewDesignAllAtOnce", () => {
  it("labels every field above it, with its help", () => {
    renderScreen()

    const email = screen.getByLabelText("E-mail")
    expect(email).toHaveAttribute("type", "email")
    expect(email).toHaveAccessibleDescription("O mesmo do cadastro")
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password")
  })

  it("draws the fields with the new design's box", () => {
    renderScreen()

    expect(screen.getByLabelText("E-mail")).toHaveClass(
      "rounded-field",
      "border-ink",
    )
  })

  it("draws the age box as a checkbox named by its own prompt", () => {
    renderScreen()

    expect(
      screen.getByRole("checkbox", { name: "Tenho mais de 18 anos" }),
    ).toBeInTheDocument()
  })

  it("says what to fix under each field and ties it to the field", async () => {
    const user = userEvent.setup()
    renderScreen()

    await user.type(screen.getByLabelText("Senha"), "curta")
    await submit(user)

    const password = screen.getByLabelText("Senha")
    expect(password).toHaveAttribute("aria-invalid", "true")
    expect(password).toHaveAccessibleDescription("Use pelo menos 8 caracteres")
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription(
      "O mesmo do cadastro Campo obrigatório",
    )
  })

  it("marks the age box invalid and says why under it", async () => {
    const user = userEvent.setup()
    renderScreen()

    await submit(user)

    const box = screen.getByRole("checkbox", { name: "Tenho mais de 18 anos" })
    expect(box).toHaveAttribute("aria-invalid", "true")
    expect(box).toHaveAccessibleDescription("Só para maiores de 18")
    expect(screen.getAllByText("Só para maiores de 18")).toHaveLength(1)
  })

  it("takes focus to the first field that refused and warns by the button", async () => {
    const user = userEvent.setup()
    renderScreen()

    await submit(user)

    expect(screen.getByLabelText("E-mail")).toHaveFocus()
    expect(screen.getByText(formRuntimeCopy.fieldsRejected)).toHaveClass(
      "text-danger",
    )
  })

  it("sends the answers once every field is right", async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    renderScreen(onDone)

    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com")
    await user.type(screen.getByLabelText("Senha"), "segredo123")
    await user.click(
      screen.getByRole("checkbox", { name: "Tenho mais de 18 anos" }),
    )
    await submit(user)

    await waitFor(() => expect(onDone).toHaveBeenCalled())
  })
})
