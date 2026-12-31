import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import { commentCopy, formRuntimeCopy, likertCopy, yearCopy } from "~/copy/forms"
import { zod } from "~/lib/helpers/zod"
import type { Flow } from "./flow.types"
import { FormRunner } from "./form-runner"
import { NewDesignContext } from "~/lib/hooks/new-design-context"
import type { Presentation } from "./presentations/presentation.types"
import { AllAtOnce } from "./presentations/all-at-once"
import { gridPresentation } from "./presentations/grid"
import { OneAtATime } from "./presentations/one-at-a-time"
import type { Question } from "./question.types"
import { renderNewDesignQuestion } from "./new-design-render-question"
import { renderQuestion } from "./render-question"

// What e2e/utils/accessibility.ts checks: WCAG 2.2 A and AA.
const WCAG_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

const options = [
  { label: "Amizade", value: "friend" },
  { label: "Namoro", value: "partner" },
  { label: "Nenhum", value: "none" },
]

const anything = zod.unknown()

const questions: Question[] = [
  {
    id: "notes",
    prompt: "Algo mais?",
    help: "Conte o que quiser",
    input: { kind: "textarea" },
    schema: anything,
  },
  {
    id: "bond",
    prompt: "Qual o vínculo?",
    input: { kind: "radio", options },
    schema: zod.string({ message: "Escolha um vínculo" }),
  },
  {
    id: "drinks",
    prompt: "O que você bebe?",
    input: { kind: "checkbox", options, exclusive: "none" },
    schema: anything,
  },
  {
    id: "city",
    prompt: "Cidade",
    input: { kind: "select", options },
    schema: anything,
  },
  {
    id: "tags",
    prompt: "Interesses",
    input: { kind: "chips", options, allowOther: true },
    schema: anything,
  },
  {
    id: "statement",
    prompt: "Eu gosto de festas",
    input: { kind: "likert", theme: "Convivência" },
    schema: anything,
  },
  {
    id: "score",
    prompt: "Como foi?",
    input: { kind: "rating" },
    schema: anything,
  },
  {
    id: "since",
    prompt: "Desde quando?",
    input: { kind: "year", optOut: { label: "Nunca fui" } },
    schema: anything,
  },
  {
    id: "guests",
    prompt: "Quantas pessoas?",
    input: { kind: "textnumber", suffix: "pessoas" },
    schema: anything,
  },
]

const ids = questions.map((question) => question.id)

const oneScreen: Flow = {
  start: "tudo",
  steps: { tudo: { kind: "screen", ids } },
  next: () => "done",
}

const NewDesign = ({ children }: { children: ReactNode }) => (
  <NewDesignContext value>{children}</NewDesignContext>
)

const renderForm = ({
  presentation = AllAtOnce,
  flow = oneScreen,
  list = questions,
  onDone = vi.fn(),
  wrapper = NewDesign,
}: {
  presentation?: Presentation
  flow?: Flow
  list?: Question[]
  onDone?: (answers: Record<string, unknown>) => void
  wrapper?: ({ children }: { children: ReactNode }) => ReactNode
} = {}) =>
  render(
    <FormRunner
      questions={list}
      flow={flow}
      presentation={presentation}
      continueLabel="Enviar"
      onDone={onDone}
    />,
    { wrapper },
  )

describe("forms under the new design", () => {
  it("ties the help to its field and keeps the label above it", async () => {
    renderForm()

    const notes = await screen.findByRole("textbox", { name: "Algo mais?" })
    expect(notes).toHaveAccessibleDescription("Conte o que quiser")
  })

  it("keeps today's look without the key", async () => {
    renderForm({ wrapper: ({ children }) => children })

    const notes = await screen.findByRole("textbox", { name: "Algo mais?" })
    expect(notes).not.toHaveAccessibleDescription("Conte o que quiser")
  })

  it("answers every kind and sends what was chosen", async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    renderForm({ onDone })

    await user.type(
      await screen.findByRole("textbox", { name: "Algo mais?" }),
      "oi",
    )

    const bond = screen.getByRole("radiogroup", { name: "Qual o vínculo?" })
    await user.click(within(bond).getByRole("radio", { name: "Namoro" }))

    const drinks = screen.getByRole("group", { name: "O que você bebe?" })
    await user.click(within(drinks).getByRole("checkbox", { name: "Amizade" }))
    await user.click(within(drinks).getByRole("checkbox", { name: "Namoro" }))

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Cidade" }),
      "friend",
    )

    const tags = screen.getByRole("group", { name: "Interesses" })
    await user.click(within(tags).getByRole("button", { name: "Amizade" }))
    expect(
      within(tags).getByRole("button", { name: "Amizade" }),
    ).toHaveAttribute("aria-pressed", "true")

    const statement = screen.getByRole("radiogroup", {
      name: "Eu gosto de festas",
    })
    await user.click(
      within(statement).getByRole("radio", {
        name: likertCopy.choices.agree,
      }),
    )

    const score = screen.getByRole("radiogroup", { name: "Como foi?" })
    await user.click(within(score).getByRole("radio", { name: /^5/ }))

    await user.selectOptions(
      screen.getByRole("combobox", { name: yearCopy.year }),
      String(new Date().getFullYear()),
    )

    await user.type(
      screen.getByRole("spinbutton", { name: "Quantas pessoas?" }),
      "2",
    )

    await user.click(screen.getByRole("button", { name: "Enviar" }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(onDone.mock.calls[0][0]).toMatchObject({
      notes: "oi",
      bond: "partner",
      drinks: ["friend", "partner"],
      city: "friend",
      tags: ["friend"],
      statement: { choice: "agree" },
      score: { score: 5 },
      since: { year: new Date().getFullYear() },
      guests: "2",
    })
  })

  it("clears the others when the option that rules them out is ticked", async () => {
    const user = userEvent.setup()
    renderForm()

    const drinks = await screen.findByRole("group", {
      name: "O que você bebe?",
    })
    await user.click(within(drinks).getByRole("checkbox", { name: "Amizade" }))
    await user.click(within(drinks).getByRole("checkbox", { name: "Nenhum" }))

    expect(
      within(drinks).getByRole("checkbox", { name: "Amizade" }),
    ).not.toBeChecked()
    expect(
      within(drinks).getByRole("checkbox", { name: "Nenhum" }),
    ).toBeChecked()
  })

  it("names the Likert's theme and offers its comment box", async () => {
    renderForm()

    expect(await screen.findByText("Convivência")).toBeInTheDocument()
    expect(
      screen.getAllByRole("textbox", { name: commentCopy.optionalLabel }),
    ).not.toHaveLength(0)
  })

  it("turns the year off when the question does not apply", async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(
      await screen.findByRole("checkbox", { name: "Nunca fui" }),
    )

    expect(screen.getByRole("combobox", { name: yearCopy.year })).toBeDisabled()
  })

  it("leaves the year out of the error once the question does not apply", () => {
    const since = questions.find((question) => question.id === "since")
    if (!since) throw new Error("the form has no year question")
    render(
      <>
        {renderNewDesignQuestion({
          question: since,
          value: { none: true },
          onChange: () => {},
          error: "Escolha um ano",
          newDesign: true,
        })}
      </>,
    )

    expect(
      screen.getByRole("combobox", { name: yearCopy.year }),
    ).not.toHaveAttribute("aria-invalid")
  })

  it("says what to do under a field that was left wrong", async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(await screen.findByRole("button", { name: "Enviar" }))

    const bond = screen.getByRole("radiogroup", { name: "Qual o vínculo?" })
    expect(await screen.findByText("Escolha um vínculo")).toBeInTheDocument()
    expect(bond).toHaveAccessibleDescription("Escolha um vínculo")
    expect(bond).toHaveAttribute("aria-invalid", "true")
  })

  it("has no accessibility violation", async () => {
    const { container } = renderForm()
    await screen.findByRole("textbox", { name: "Algo mais?" })

    const results = await axe.run(container, {
      runOnly: { type: "tag", values: WCAG_AA_TAGS },
      // jsdom paints nothing, so contrast is checked by
      // app/design-tokens.test.ts and in the browser instead.
      rules: { "color-contrast": { enabled: false } },
    })

    expect(results.violations.map(({ id }) => id)).toEqual([])
  })

  it("draws a grid of questions in the new look too", async () => {
    const Grid = gridPresentation([{ kind: "question", id: "notes", span: 6 }])
    renderForm({ presentation: Grid })

    const notes = await screen.findByRole("textbox", { name: "Algo mais?" })
    expect(notes).toHaveAccessibleDescription("Conte o que quiser")
  })

  it("still renders a caller's own renderer through the default one", async () => {
    render(
      <FormRunner
        questions={[questions[0]]}
        flow={{
          start: "tudo",
          steps: { tudo: { kind: "screen", ids: ["notes"] } },
          next: () => "done",
        }}
        presentation={AllAtOnce}
        renderQuestion={(args) => renderQuestion(args)}
      />,
      { wrapper: NewDesign },
    )

    const notes = await screen.findByRole("textbox", { name: "Algo mais?" })
    expect(notes).toHaveAccessibleDescription("Conte o que quiser")
  })
})

describe("one question at a time under the new design", () => {
  const steps: Flow = {
    start: "bond",
    steps: {
      bond: { kind: "screen", ids: ["bond"] },
      notes: { kind: "screen", ids: ["notes"] },
    },
    next: (step) => (step === "bond" ? "notes" : "done"),
  }

  it("asks the question as a heading that names its choices", async () => {
    renderForm({ presentation: OneAtATime, flow: steps })

    expect(
      await screen.findByRole("heading", { name: "Qual o vínculo?" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("radiogroup", { name: "Qual o vínculo?" }),
    ).toBeInTheDocument()
  })

  it("moves on, and the way back is a named button", async () => {
    const user = userEvent.setup()
    renderForm({ presentation: OneAtATime, flow: steps })

    await user.click(await screen.findByRole("radio", { name: "Amizade" }))
    await user.click(screen.getByRole("button", { name: "Enviar" }))

    expect(
      await screen.findByRole("heading", { name: "Algo mais?" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("textbox", { name: "Algo mais?" }),
    ).toHaveAccessibleDescription("Conte o que quiser")

    await user.click(
      screen.getByRole("button", { name: formRuntimeCopy.back }),
    )
    expect(
      await screen.findByRole("heading", { name: "Qual o vínculo?" }),
    ).toBeInTheDocument()
  })
})
