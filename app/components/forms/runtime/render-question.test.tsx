import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { zod } from "~/lib/helpers/zod"
import type { InputSpec, Question } from "./question.types"
import { renderQuestion } from "./render-question"

const question = (input: InputSpec): Question => ({
  id: "campo",
  prompt: "Pergunta",
  input,
  schema: zod.unknown(),
})

const draw = (input: InputSpec, value: unknown = undefined) => {
  const onChange = vi.fn()
  render(
    <>
      <label htmlFor="campo" id="campo-prompt">
        Pergunta
      </label>
      {renderQuestion({
        question: question(input),
        value,
        onChange,
        labelledBy: "campo-prompt",
      })}
    </>,
  )
  return onChange
}

const options = [
  { label: "Sim", value: "sim" },
  { label: "Não", value: "nao" },
  { label: "Talvez", value: "talvez" },
]

describe("renderQuestion", () => {
  it("draws a text field that reports what was typed", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "text" })

    await user.type(screen.getByLabelText("Pergunta"), "a")

    expect(onChange).toHaveBeenCalledWith("a")
  })

  it("draws a number field", () => {
    draw({ kind: "textnumber" })

    expect(screen.getByRole("spinbutton")).toBeInTheDocument()
  })

  it("draws the prefix and the suffix a number question carries", () => {
    draw({ kind: "textnumber", prefix: "R$", suffix: "pessoas" })

    expect(screen.getByText("R$")).toBeInTheDocument()
    expect(screen.getByText("pessoas")).toBeInTheDocument()
    expect(screen.getByRole("spinbutton")).toBeInTheDocument()
  })

  it("draws no affixes for a number question without them", () => {
    const { container } = render(
      <>
        {renderQuestion({
          question: question({ kind: "textnumber" }),
          value: undefined,
          onChange: vi.fn(),
        })}
      </>,
    )

    expect(container.textContent).toBe("")
  })

  it("draws a multiline field that reports what was typed", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "textarea" })

    const field = screen.getByLabelText("Pergunta")
    expect(field.tagName).toBe("TEXTAREA")

    await user.type(field, "b")
    expect(onChange).toHaveBeenCalledWith("b")
  })

  it("draws a date field", () => {
    draw({ kind: "date" })

    expect(screen.getByLabelText("Pergunta")).toHaveAttribute("type", "date")
  })

  it("draws a datetime field holding what it was given", () => {
    draw({ kind: "datetime" }, "2026-09-01T20:00")

    const field = screen.getByLabelText("Pergunta")
    expect(field).toHaveAttribute("type", "datetime-local")
    expect(field).toHaveValue("2026-09-01T20:00")
  })

  it("reports the datetime that was picked", () => {
    const onChange = draw({ kind: "datetime" })

    fireEvent.change(screen.getByLabelText("Pergunta"), {
      target: { value: "2026-09-01T20:00" },
    })

    expect(onChange).toHaveBeenCalledWith("2026-09-01T20:00")
  })

  it("draws a select and reports the chosen option", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "select", options })

    await user.selectOptions(screen.getByLabelText("Pergunta"), "nao")

    expect(onChange).toHaveBeenCalledWith("nao")
  })

  it("draws one radio per option and reports the chosen value", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "radio", options })

    expect(screen.getAllByRole("radio")).toHaveLength(3)

    await user.click(screen.getByRole("radio", { name: "Talvez" }))
    expect(onChange).toHaveBeenCalledWith("talvez")
  })

  it("marks the currently chosen radio", () => {
    draw({ kind: "radio", options }, "sim")

    expect(screen.getByRole("radio", { name: "Sim" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Não" })).not.toBeChecked()
  })

  it("draws one checkbox per option and reports an array", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "checkbox", options })

    await user.click(screen.getByRole("checkbox", { name: "Sim" }))

    expect(onChange).toHaveBeenCalledWith(["sim"])
  })

  it("adds to the existing selection", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "checkbox", options }, ["sim"])

    await user.click(screen.getByRole("checkbox", { name: "Talvez" }))

    expect(onChange).toHaveBeenCalledWith(["sim", "talvez"])
  })

  it("removes from the existing selection", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "checkbox", options }, ["sim", "talvez"])

    await user.click(screen.getByRole("checkbox", { name: "Sim" }))

    expect(onChange).toHaveBeenCalledWith(["talvez"])
  })

  it("clears every other choice when the exclusive one is ticked", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "checkbox", options, exclusive: "nao" }, [
      "sim",
      "talvez",
    ])

    await user.click(screen.getByRole("checkbox", { name: "Não" }))

    expect(onChange).toHaveBeenCalledWith(["nao"])
  })

  it("clears the exclusive choice when another one is ticked", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "checkbox", options, exclusive: "nao" }, [
      "nao",
    ])

    await user.click(screen.getByRole("checkbox", { name: "Sim" }))

    expect(onChange).toHaveBeenCalledWith(["sim"])
  })

  it("labels a choice group with the prompt", () => {
    draw({ kind: "radio", options })

    expect(screen.getByRole("radiogroup")).toHaveAccessibleName("Pergunta")
  })

  // A finger needs 44px, and a one-line alternative was drawing a 25px row.
  // jsdom has no layout, so the size is measured in the browser; what a test
  // can hold onto is the class asking for it. Asked for only where the pointer
  // is a finger: with a mouse the same row reads as three separate questions.
  it.each(["radio", "checkbox"] as const)(
    "gives each %s alternative a row a finger can hit",
    (kind) => {
      draw({ kind, options })

      for (const control of screen.getAllByRole(kind)) {
        expect(control.closest("label")).toHaveClass("pointer-coarse:min-h-11")
      }
    },
  )

  it("draws a chip per option and reports an array", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "chips", options })

    await user.click(screen.getByRole("button", { name: "Sim" }))

    expect(onChange).toHaveBeenCalledWith(["sim"])
  })

  it("labels a chip group with the prompt", () => {
    draw({ kind: "chips", options })

    expect(screen.getByRole("group")).toHaveAccessibleName("Pergunta")
  })

  it("keeps chips to the listed options unless the question allows more", () => {
    draw({ kind: "chips", options })

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })

  it("lets a chip question take an answer that is not listed", async () => {
    const user = userEvent.setup()
    const onChange = draw(
      { kind: "chips", options, allowOther: true },
      ["sim"],
    )

    await user.type(screen.getByRole("textbox"), "Quem sabe{Enter}")

    expect(onChange).toHaveBeenCalledWith(["sim", "Quem sabe"])
  })

  it("words the invitation the way the question asked", () => {
    draw({
      kind: "chips",
      options,
      allowOther: true,
      otherPlaceholder: "Não se vê aqui?",
    })

    expect(screen.getByRole("textbox")).toHaveAttribute(
      "placeholder",
      "Não se vê aqui?",
    )
  })

  // Same 44px a finger needs, for the same reason: a pill is a control. Only
  // where the pointer is a finger, though — a pill is small type in a form of
  // many questions, and a mouse does not need the room.
  it("gives each chip a target a finger can hit", () => {
    draw({ kind: "chips", options })

    for (const pill of screen.getAllByRole("button")) {
      expect(pill).toHaveClass("pointer-coarse:min-h-11")
    }
  })

  it("draws an e-mail field that reports what was typed", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "email" })

    const field = screen.getByLabelText("Pergunta")
    expect(field).toHaveAttribute("type", "email")

    await user.type(field, "a")
    expect(onChange).toHaveBeenCalledWith("a")
  })

  it("draws a masked password field that reports what was typed", async () => {
    const user = userEvent.setup()
    const onChange = draw({ kind: "password", autoComplete: "new-password" })

    const field = screen.getByLabelText("Pergunta")
    expect(field).toHaveAttribute("type", "password")
    expect(field).toHaveAttribute("autocomplete", "new-password")

    await user.type(field, "a")
    expect(onChange).toHaveBeenCalledWith("a")
  })
  it("draws a single checkbox labelled by the prompt, answering with a boolean", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <>
        {renderQuestion({
          question: {
            id: "over18",
            prompt: "Sou maior de 18 anos",
            input: { kind: "boolean" },
            schema: zod.boolean(),
          },
          value: undefined,
          onChange,
        })}
      </>,
    )

    const box = screen.getByRole("checkbox", { name: "Sou maior de 18 anos" })
    expect(box).not.toBeChecked()

    await user.click(box)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it("shows a boolean already answered as checked", () => {
    render(
      <>
        {renderQuestion({
          question: {
            id: "over18",
            prompt: "Sou maior de 18 anos",
            input: { kind: "boolean" },
            schema: zod.boolean(),
          },
          value: true,
          onChange: vi.fn(),
        })}
      </>,
    )

    expect(
      screen.getByRole("checkbox", { name: "Sou maior de 18 anos" }),
    ).toBeChecked()
  })
  it("carries a placeholder through to the control", () => {
    draw({ kind: "email", placeholder: "email@exemplo.com" })

    expect(screen.getByLabelText("Pergunta")).toHaveAttribute(
      "placeholder",
      "email@exemplo.com",
    )
  })

  it("draws no placeholder when the question asked for none", () => {
    draw({ kind: "text" })

    expect(screen.getByLabelText("Pergunta")).not.toHaveAttribute("placeholder")
  })

  describe("rating", () => {
    it("draws the five scores as one labelled group, named at the ends", () => {
      draw({ kind: "rating" })

      expect(
        screen.getByRole("radiogroup", { name: "Pergunta" }),
      ).toBeInTheDocument()
      expect(
        screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent),
      ).toEqual(["1Muito ruim", "2", "3", "4", "5Excelente"])
    })

    it("reports the score picked as a number", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "rating", comment: "none" })

      await user.click(screen.getAllByRole("radio")[3])

      expect(onChange).toHaveBeenCalledWith({ score: 4 })
    })

    it("marks the score it was given", () => {
      draw({ kind: "rating" }, { score: 2 })

      expect(screen.getAllByRole("radio")[1]).toBeChecked()
    })

    it("keeps the comment already written when the score changes", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "rating" }, { score: 2, comment: "Frio" })

      await user.click(screen.getAllByRole("radio")[4])

      expect(onChange).toHaveBeenCalledWith({ score: 5, comment: "Frio" })
    })

    it("draws an optional comment box unless told otherwise", () => {
      draw({ kind: "rating" })

      expect(
        screen.getByRole("textbox", { name: "Comentário (opcional)" }),
      ).toBeInTheDocument()
    })

    it("draws no comment box when the question takes none", () => {
      draw({ kind: "rating", comment: "none" })

      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    })

    it("labels a required comment without the optional mark", () => {
      draw({ kind: "rating", comment: "required" })

      expect(
        screen.getByRole("textbox", { name: "Comentário" }),
      ).toBeInTheDocument()
    })
  })

  describe("a choice with a comment", () => {
    it("answers a single choice with the choice and the comment", async () => {
      const user = userEvent.setup()
      const onChange = draw(
        { kind: "radio", options, comment: "optional" },
        { comment: "Depende" },
      )

      await user.click(screen.getByRole("radio", { name: "Talvez" }))

      expect(onChange).toHaveBeenCalledWith({
        choice: "talvez",
        comment: "Depende",
      })
    })

    it("marks the single choice kept beside the comment", () => {
      draw({ kind: "radio", options, comment: "optional" }, { choice: "nao" })

      expect(screen.getByRole("radio", { name: "Não" })).toBeChecked()
    })

    it("keeps the single choice when a comment is written", () => {
      const onChange = draw(
        { kind: "radio", options, comment: "required" },
        { choice: "sim" },
      )

      fireEvent.change(screen.getByRole("textbox", { name: "Comentário" }), {
        target: { value: "Valeu" },
      })

      expect(onChange).toHaveBeenCalledWith({ choice: "sim", comment: "Valeu" })
    })

    it("answers multiple choices with the list and the comment", async () => {
      const user = userEvent.setup()
      const onChange = draw(
        { kind: "checkbox", options, comment: "optional" },
        { choices: ["sim"], comment: "Ambos" },
      )

      await user.click(screen.getByRole("checkbox", { name: "Não" }))

      expect(onChange).toHaveBeenCalledWith({
        choices: ["sim", "nao"],
        comment: "Ambos",
      })
    })

    it("drops the comment once it is erased, keeping the choices", () => {
      const onChange = draw(
        { kind: "checkbox", options, comment: "optional" },
        { choices: ["sim"], comment: "Ambos" },
      )

      fireEvent.change(
        screen.getByRole("textbox", { name: "Comentário (opcional)" }),
        { target: { value: "" } },
      )

      expect(onChange.mock.calls[0][0]).toStrictEqual({ choices: ["sim"] })
    })

    it("draws no comment box on a plain choice", () => {
      draw({ kind: "radio", options })

      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    })
  })

  describe("likert", () => {
    it("draws no comment box when the statement takes none", () => {
      draw({ kind: "likert", comment: "none" })

      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    })

    it("labels a required comment without the optional mark", () => {
      draw({ kind: "likert", comment: "required" })

      expect(
        screen.getByRole("textbox", { name: "Comentário" }),
      ).toBeInTheDocument()
    })

    it("draws the five points of the scale as one labelled group", () => {
      draw({ kind: "likert" })

      const group = screen.getByRole("radiogroup", { name: "Pergunta" })
      expect(group).toBeInTheDocument()
      const names = [
        "Discordo totalmente",
        "Discordo",
        "Depende",
        "Concordo",
        "Concordo totalmente",
      ]
      expect(screen.getAllByRole("radio")).toEqual(
        names.map((name) => screen.getByRole("radio", { name })),
      )
    })

    it("numbers each point with the key that picks it", () => {
      draw({ kind: "likert" })

      expect(
        screen
          .getAllByRole("radio")
          .map((radio) => [
            radio.getAttribute("aria-keyshortcuts"),
            radio.closest("label")?.querySelector("kbd")?.textContent,
          ]),
      ).toEqual([
        ["1", "1"],
        ["2", "2"],
        ["3", "3"],
        ["4", "4"],
        ["5", "5"],
      ])
    })

    it("reports the choice picked", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "likert" })

      await user.click(screen.getByRole("radio", { name: "Concordo" }))

      expect(onChange).toHaveBeenCalledWith({ choice: "agree" })
    })

    it("keeps the comment already written when the choice changes", async () => {
      const user = userEvent.setup()
      const onChange = draw(
        { kind: "likert" },
        { choice: "agree", comment: "Às vezes" },
      )

      await user.click(screen.getByRole("radio", { name: "Depende" }))

      expect(onChange).toHaveBeenCalledWith({
        choice: "depends",
        comment: "Às vezes",
      })
    })

    it("keeps the choice when a comment is written", () => {
      const onChange = draw({ kind: "likert" }, { choice: "disagree" })

      fireEvent.change(
        screen.getByRole("textbox", { name: "Comentário (opcional)" }),
        { target: { value: "Já mudei de ideia" } },
      )

      expect(onChange).toHaveBeenCalledWith({
        choice: "disagree",
        comment: "Já mudei de ideia",
      })
    })

    it("drops the comment once it is erased", () => {
      const onChange = draw(
        { kind: "likert" },
        { choice: "disagree", comment: "Já mudei de ideia" },
      )

      fireEvent.change(
        screen.getByRole("textbox", { name: "Comentário (opcional)" }),
        { target: { value: "" } },
      )

      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange.mock.calls[0][0]).toStrictEqual({ choice: "disagree" })
    })

    it("shows the answer it was given", () => {
      draw({ kind: "likert" }, { choice: "strongly_agree", comment: "Sim" })

      expect(
        screen.getByRole("radio", { name: "Concordo totalmente" }),
      ).toBeChecked()
      expect(
        screen.getByRole("textbox", { name: "Comentário (opcional)" }),
      ).toHaveValue("Sim")
    })
  })

  describe("year", () => {
    const optOut = { label: "Não vivo a não-monogamia hoje" }

    it("draws the year as one labelled group", () => {
      draw({ kind: "year" })

      const group = screen.getByRole("group", { name: "Pergunta" })
      expect(group).toContainElement(
        screen.getByRole("combobox", { name: "Ano" }),
      )
      expect(
        screen.queryByRole("combobox", { name: "Mês" }),
      ).not.toBeInTheDocument()
    })

    it("offers the years from this one back", () => {
      draw({ kind: "year" })

      const years = screen.getByRole("combobox", { name: "Ano" })
      const offered = Array.from(years.querySelectorAll("option"))
        .map((option) => option.value)
        .filter(Boolean)
      expect(offered[0]).toBe(String(new Date().getFullYear()))
      expect(offered.at(-1)).toBe("1950")
    })

    it("reports the year picked", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "year" })

      await user.selectOptions(
        screen.getByRole("combobox", { name: "Ano" }),
        "2019",
      )

      expect(onChange).toHaveBeenCalledWith({ year: 2019 })
    })

    it("clears the answer when the year is unpicked", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "year" }, { year: 2019 })

      await user.selectOptions(
        screen.getByRole("combobox", { name: "Ano" }),
        "",
      )

      expect(onChange).toHaveBeenCalledWith(undefined)
    })

    it("shows the year it was given", () => {
      draw({ kind: "year" }, { year: 2019 })

      expect(screen.getByRole("combobox", { name: "Ano" })).toHaveValue("2019")
    })

    it("draws no way to opt out unless the question offers one", () => {
      draw({ kind: "year" })

      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    })

    it("reports opting out", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "year", optOut }, { year: 2019 })

      await user.click(screen.getByRole("checkbox", { name: optOut.label }))

      expect(onChange).toHaveBeenCalledWith({ none: true })
    })

    it("turns the year off while opted out", () => {
      draw({ kind: "year", optOut }, { none: true })

      expect(screen.getByRole("checkbox", { name: optOut.label })).toBeChecked()
      expect(screen.getByRole("combobox", { name: "Ano" })).toBeDisabled()
    })

    it("clears the answer when opting back in", async () => {
      const user = userEvent.setup()
      const onChange = draw({ kind: "year", optOut }, { none: true })

      await user.click(screen.getByRole("checkbox", { name: optOut.label }))

      expect(onChange).toHaveBeenCalledWith(undefined)
    })
  })
})
