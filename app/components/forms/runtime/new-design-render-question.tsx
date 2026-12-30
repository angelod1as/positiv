import { Checkbox } from "~/components/design/checkbox"
import { fieldBoxClassName } from "~/components/design/field"
import { renderQuestion } from "./render-question"
import type { RenderQuestion } from "./presentations/presentation.types"

const asText = (value: unknown) => (typeof value === "string" ? value : "")

/**
 * The controls of the new design (docs/design-system.md, Forms), for the kinds
 * drawn so far: one line of text and the yes-or-no box. Every other kind is
 * still today's control until its screen's ticket draws it.
 */
export const renderNewDesignQuestion: RenderQuestion = (args) => {
  const { question, value, onChange, labelledBy, describedBy, error } = args
  const { input } = question

  switch (input.kind) {
    case "text":
    case "email":
    case "password":
      return (
        <input
          id={question.id}
          type={input.kind}
          autoComplete={
            input.kind === "email"
              ? "email"
              : input.kind === "password"
                ? input.autoComplete
                : undefined
          }
          placeholder={input.placeholder}
          className={fieldBoxClassName}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "boolean":
      // The box draws its prompt beside it and its error under it, so the
      // error is tied to it the same way as on every other checkbox.
      return (
        <Checkbox
          id={question.id}
          label={question.prompt}
          error={error}
          aria-describedby={describedBy}
          checked={value === true}
          onCheckedChange={(checked) => onChange(checked === true)}
        />
      )

    default:
      return renderQuestion(args)
  }
}
