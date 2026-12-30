import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import axe from "axe-core"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { NewDesignContext } from "~/lib/hooks/new-design-context"
import { buildLikertFlow } from "./build-likert-flow"
import { buildLikertQuestions } from "./build-likert-questions"
import { LikertOneAtATime } from "./likert-one-at-a-time"

const questions = buildLikertQuestions([
  { key: "ciume", text: "Sinto ciúme e tudo bem." },
  { key: "consentimento", text: "Pergunto antes de tocar." },
])

const setup = ({ newDesign = false }: { newDesign?: boolean } = {}) => {
  const commit = vi.fn().mockResolvedValue({ ok: true })
  const onDone = vi.fn()
  const user = userEvent.setup()

  const { container } = render(
    <NewDesignContext value={newDesign}>
      <FormRunner
        questions={questions}
        flow={buildLikertFlow(questions, commit)}
        presentation={LikertOneAtATime}
        onDone={onDone}
      />
    </NewDesignContext>,
  )

  return { user, commit, onDone, container }
}

const first = () =>
  screen.getByRole("heading", { name: "Sinto ciúme e tudo bem." })
const second = () =>
  screen.queryByRole("heading", { name: "Pergunto antes de tocar." })
const comment = () => screen.getByRole("textbox", { name: /Comentário/ })
const reviewHeading = () =>
  screen.findByRole("heading", { name: "Revise suas respostas" })
const edit = (statement: string) =>
  screen.getByRole("button", { name: `Editar: ${statement}` })
const card = (statement: string) =>
  screen.getByText(statement, { selector: "li p" }).closest("li")
const confirmButtons = () =>
  screen.getAllByRole("button", { name: "Confirmar e enviar" })

describe("LikertOneAtATime keyboard", () => {
  it.each([
    ["1", "Discordo totalmente"],
    ["2", "Discordo"],
    ["3", "Depende"],
    ["4", "Concordo"],
    ["5", "Concordo totalmente"],
  ])("picks the option numbered %s", async (key, choice) => {
    const { user } = setup()

    await user.keyboard(key)

    expect(screen.getByRole("radio", { name: choice })).toBeChecked()
    expect(screen.getByRole("radio", { name: choice })).toHaveFocus()
  })

  it.each([["{Enter}"], [" "], ["{ArrowRight}"]])(
    "moves on with %s",
    async (key) => {
      const { user } = setup()

      await user.keyboard("4")
      await user.keyboard(key)

      expect(second()).toBeVisible()
    },
  )

  it("moves back with the left arrow, keeping the answer", async () => {
    const { user } = setup()

    await user.keyboard("4{Enter}")
    await user.keyboard("{ArrowLeft}")

    expect(first()).toBeVisible()
    expect(screen.getByRole("radio", { name: "Concordo" })).toBeChecked()
  })

  it("does not move on without an answer", async () => {
    const { user } = setup()

    await user.keyboard("{Enter}")

    expect(first()).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha uma opção")
  })

  it("answers the whole scale and sends it from the keyboard alone", async () => {
    const { user, commit, onDone } = setup()

    await user.keyboard("2{Enter}")
    expect(
      await screen.findByRole("heading", { name: "Pergunto antes de tocar." }),
    ).toBeVisible()
    await user.keyboard("5{Enter}")
    expect(await reviewHeading()).toBeVisible()
    expect(commit).not.toHaveBeenCalled()

    await user.keyboard("{Tab}{Enter}")

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(commit).toHaveBeenCalledWith({
      ciume: { choice: "disagree" },
      consentimento: { choice: "strongly_agree" },
    })
  })

  it("writes numbers, spaces, arrows and new lines in the comment", async () => {
    const { user } = setup()

    await user.keyboard("4")
    await user.click(comment())
    await user.keyboard("1 e 5{Enter}ok{ArrowLeft}{ArrowRight}")

    expect(comment()).toHaveValue("1 e 5\nok")
    expect(first()).toBeVisible()
    expect(screen.getByRole("radio", { name: "Concordo" })).toBeChecked()
  })

  it.each([["{Control>}{Enter}{/Control}"], ["{Meta>}{Enter}{/Meta}"]])(
    "moves on from the comment with %s",
    async (keys) => {
      const { user } = setup()

      await user.keyboard("4")
      await user.click(comment())
      await user.keyboard(`ok${keys}`)

      expect(second()).toBeVisible()
    },
  )

  it("leaves the comment with Escape, so the shortcuts work again", async () => {
    const { user } = setup()

    await user.keyboard("4")
    await user.click(comment())
    await user.keyboard("{Escape}")

    expect(comment()).not.toHaveFocus()
    expect(screen.getByRole("radio", { name: "Concordo" })).toHaveFocus()

    await user.keyboard("2")
    expect(screen.getByRole("radio", { name: "Discordo" })).toBeChecked()
  })

  it("leaves browser shortcuts alone", async () => {
    const { user } = setup()

    await user.keyboard("{Control>}1{/Control}{Meta>}{ArrowLeft}{/Meta}")

    expect(
      screen.getByRole("radio", { name: "Discordo totalmente" }),
    ).not.toBeChecked()
  })

  it("lets Space pick a radio reached with Tab instead of moving on", async () => {
    const { user } = setup()

    screen.getByRole("radio", { name: "Depende" }).focus()
    await user.keyboard(" ")

    expect(first()).toBeVisible()
    expect(screen.getByRole("radio", { name: "Depende" })).toBeChecked()

    await user.keyboard(" ")
    expect(second()).toBeVisible()
  })

  it("lets a focused back button go back with Enter", async () => {
    const { user } = setup()

    await user.keyboard("4{Enter}")
    screen.getByRole("button", { name: "Voltar" }).focus()
    await user.keyboard("{Enter}")

    expect(first()).toBeVisible()
  })

  it("leaves Enter to any other focused control", async () => {
    const { user } = setup()
    const widget = document.createElement("div")
    widget.setAttribute("role", "button")
    widget.tabIndex = 0
    document.body.append(widget)

    await user.keyboard("4")
    widget.focus()
    await user.keyboard("{Enter}")

    expect(first()).toBeVisible()
    widget.remove()
  })

  it("tells assistive technology about the number keys", () => {
    setup()

    expect(screen.getByRole("radio", { name: "Depende" })).toHaveAttribute(
      "aria-keyshortcuts",
      "3",
    )
  })
})

describe("LikertOneAtATime review", () => {
  const answerAll = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.keyboard("2")
    await user.click(comment())
    await user.keyboard("Depende do dia{Control>}{Enter}{/Control}")
    expect(second()).toBeVisible()
    await user.keyboard("5{Enter}")
    expect(await reviewHeading()).toBeVisible()
  }

  it("counts only the statements in the progress", () => {
    setup()

    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "2",
    )
  })

  it("shows every statement with its answer and comment before sending", async () => {
    const { user, commit } = setup()
    await answerAll(user)

    const ciume = card("Sinto ciúme e tudo bem.")
    expect(ciume).toHaveTextContent("Discordo")
    expect(ciume).toHaveTextContent("Depende do dia")
    expect(card("Pergunto antes de tocar.")).toHaveTextContent(
      "Concordo totalmente",
    )
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
    expect(commit).not.toHaveBeenCalled()
  })

  it("numbers the cards in the order the statements were asked", async () => {
    const { user } = setup()
    await answerAll(user)

    expect(card("Sinto ciúme e tudo bem.")).toHaveTextContent(/^1/)
    expect(card("Pergunto antes de tocar.")).toHaveTextContent(/^2/)
  })

  it.each([
    ["top", 0],
    ["bottom", 1],
  ])("sends from the confirm button at the %s", async (_, which) => {
    const { user, commit, onDone } = setup()
    await answerAll(user)

    expect(confirmButtons()).toHaveLength(2)
    await user.click(confirmButtons()[which])

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(commit).toHaveBeenCalledWith({
      ciume: { choice: "disagree", comment: "Depende do dia" },
      consentimento: { choice: "strongly_agree" },
    })
  })

  it("counts the statement being edited among the statements only", async () => {
    const { user } = setup()
    await answerAll(user)

    await user.click(edit("Pergunto antes de tocar."))

    const progress = screen.getByRole("progressbar")
    expect(progress).toHaveAttribute("aria-valuenow", "2")
    expect(progress).toHaveAttribute("aria-valuemax", "2")
  })

  it("edits an answer and comes straight back to the review", async () => {
    const { user, commit } = setup()
    await answerAll(user)

    await user.click(edit("Sinto ciúme e tudo bem."))
    expect(first()).toBeVisible()
    expect(screen.getByRole("radio", { name: "Discordo" })).toBeChecked()

    await user.keyboard("4{Enter}")

    expect(await reviewHeading()).toBeVisible()
    expect(card("Sinto ciúme e tudo bem.")).toHaveTextContent("Concordo")
    expect(edit("Sinto ciúme e tudo bem.")).toHaveFocus()
    expect(commit).not.toHaveBeenCalled()
  })

  it("ignores the answer shortcuts on the review", async () => {
    const { user, commit } = setup()
    await answerAll(user)

    await user.keyboard("1{ArrowRight}{ArrowLeft}")

    expect(await reviewHeading()).toBeVisible()
    expect(card("Pergunto antes de tocar.")).toHaveTextContent(
      "Concordo totalmente",
    )
    expect(commit).not.toHaveBeenCalled()
  })

  it("ignores the answer shortcuts on the review of a single statement", async () => {
    const single = questions.slice(0, 1)
    const commit = vi.fn().mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(
      <FormRunner
        questions={single}
        flow={buildLikertFlow(single, commit)}
        presentation={LikertOneAtATime}
      />,
    )

    await user.keyboard("2{Enter}")
    expect(await reviewHeading()).toBeVisible()
    await user.keyboard("5")

    expect(card("Sinto ciúme e tudo bem.")).toHaveTextContent("Discordo")
    expect(card("Sinto ciúme e tudo bem.")).not.toHaveTextContent(
      "Concordo totalmente",
    )
  })

  it("says it is sending while the answers go out", async () => {
    const commit = vi.fn(() => new Promise<never>(() => {}))
    const user = userEvent.setup()
    render(
      <FormRunner
        questions={questions}
        flow={buildLikertFlow(questions, commit)}
        presentation={LikertOneAtATime}
        pendingLabel="Enviando..."
      />,
    )
    await answerAll(user)

    await user.click(confirmButtons()[0])

    const sending = await screen.findAllByRole("button", {
      name: "Enviando...",
    })
    expect(sending).toHaveLength(2)
    for (const button of sending) expect(button).toBeDisabled()
  })
})

describe("LikertOneAtATime under the new design", () => {
  it.each([
    ["1", "Discordo totalmente"],
    ["5", "Concordo totalmente"],
  ])("picks the option numbered %s from the keyboard", async (key, choice) => {
    const { user } = setup({ newDesign: true })

    await user.keyboard(key)

    expect(screen.getByRole("radio", { name: new RegExp(`^${choice}`) })).toBeChecked()
    expect(screen.getByRole("radio", { name: new RegExp(`^${choice}`) })).toHaveFocus()
  })

  it("names the scale by its statement and offers the comment", async () => {
    setup({ newDesign: true })

    expect(
      await screen.findByRole("radiogroup", { name: "Sinto ciúme e tudo bem." }),
    ).toBeInTheDocument()
    expect(comment()).toBeInTheDocument()
  })

  it("answers the whole scale, reviews, edits and sends from the keyboard", async () => {
    const { user, commit, onDone } = setup({ newDesign: true })

    await user.keyboard("2{Enter}")
    expect(
      await screen.findByRole("heading", { name: "Pergunto antes de tocar." }),
    ).toBeVisible()
    await user.keyboard("5{Enter}")
    expect(await reviewHeading()).toBeVisible()

    await user.click(edit("Sinto ciúme e tudo bem."))
    await user.keyboard("4{Enter}")
    expect(await reviewHeading()).toBeVisible()
    expect(card("Sinto ciúme e tudo bem.")).toHaveTextContent("Concordo")

    await user.click(confirmButtons()[0])

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(commit).toHaveBeenCalledWith({
      ciume: { choice: "agree" },
      consentimento: { choice: "strongly_agree" },
    })
  })

  it("has no accessibility violation on a statement", async () => {
    const { container } = setup({ newDesign: true })
    await screen.findByRole("radiogroup", { name: "Sinto ciúme e tudo bem." })

    const results = await axe.run(container, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
      rules: { "color-contrast": { enabled: false } },
    })

    expect(results.violations.map(({ id }) => id)).toEqual([])
  })
})
