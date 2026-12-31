import { ReplayHidden } from "~/components/atoms/replay-hidden/replay-hidden"
import { fieldLabelClassName } from "~/components/design/field"
import { FieldError, FieldHint } from "~/components/design/field-shell"
import type { Question } from "~/components/forms/runtime/question.types"
import { cn } from "~/lib/utils"
import { isChoice } from "./is-choice"
import { ownsItsPrompt } from "./owns-its-prompt"
import type { RenderQuestion } from "./presentation.types"

type NewDesignQuestionFieldProps = {
  question: Question
  value: unknown
  error: string | undefined
  onAnswer: (value: unknown) => void
  renderQuestion: RenderQuestion
  className?: string
}

/**
 * One question under the new design (docs/design-system.md, Forms): the label
 * always above, the help under it, the control, and the error below saying
 * what to do, tied to the control so a screen reader reads them with it.
 *
 * A group of alternatives has no single control for a label to point at, so
 * its prompt names the group through aria-labelledby instead.
 */
export const NewDesignQuestionField = ({
  question,
  value,
  error,
  onAnswer,
  renderQuestion,
  className,
}: NewDesignQuestionFieldProps) => {
  const promptId = `${question.id}-prompt`
  const choice = isChoice(question)
  const helpId = `${question.id}-help`
  const errorId = `${question.id}-error`
  // A box draws its own prompt beside it and its own error under it.
  const carriesPrompt = !ownsItsPrompt(question)
  // The help describes the control wherever it is drawn (above a field, under
  // a box); the error only when this field draws it, not the box itself.
  const describedBy =
    [question.help && helpId, carriesPrompt && error && errorId]
      .filter(Boolean)
      .join(" ") || undefined

  return (
    // The id rides on the wrapper, where the rejection notice finds the field.
    <div
      data-question-id={question.id}
      className={cn("flex flex-col gap-2", className)}
    >
      {question.input.kind === "likert" && question.input.theme ? (
        <span className="text-label font-bold text-soft uppercase">
          {question.input.theme}
        </span>
      ) : null}

      {carriesPrompt && choice ? (
        <span id={promptId} className={fieldLabelClassName}>
          {question.prompt}
        </span>
      ) : carriesPrompt ? (
        <label htmlFor={question.id} className={fieldLabelClassName}>
          {question.prompt}
        </label>
      ) : null}

      {question.help && carriesPrompt ? (
        <FieldHint id={helpId}>{question.help}</FieldHint>
      ) : null}

      <ReplayHidden>
        {renderQuestion({
          question,
          value,
          onChange: onAnswer,
          labelledBy: carriesPrompt && choice ? promptId : undefined,
          describedBy,
          error,
          newDesign: true,
        })}
      </ReplayHidden>

      {question.help && !carriesPrompt ? (
        <FieldHint id={helpId}>{question.help}</FieldHint>
      ) : null}

      {error && carriesPrompt ? (
        <div role="alert">
          <FieldError id={errorId}>{error}</FieldError>
        </div>
      ) : null}
    </div>
  )
}
