import { ReplayHidden } from "~/components/atoms/replay-hidden/replay-hidden"
import { fieldLabelClassName } from "~/components/design/field"
import { FieldError, FieldHint } from "~/components/design/field-shell"
import type { Question } from "~/components/forms/runtime/question.types"
import { ownsItsPrompt } from "./owns-its-prompt"
import type { RenderQuestion } from "./presentation.types"

type NewDesignQuestionFieldProps = {
  question: Question
  value: unknown
  error: string | undefined
  onAnswer: (value: unknown) => void
  renderQuestion: RenderQuestion
}

/**
 * One question under the new design (docs/design-system.md, Forms): the label
 * always above, the help under it, the control, and the error below saying
 * what to do, tied to the control so a screen reader reads them with it.
 *
 * Today only one-line fields and the yes-or-no box: the kinds that answer
 * as a group of alternatives join with the screens that ask them.
 */
export const NewDesignQuestionField = ({
  question,
  value,
  error,
  onAnswer,
  renderQuestion,
}: NewDesignQuestionFieldProps) => {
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
    <div data-question-id={question.id} className="flex flex-col gap-2">
      {carriesPrompt ? (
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
          describedBy,
          error,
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
