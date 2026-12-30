import { Button } from "~/components/design/button"
import { FieldError } from "~/components/design/field-shell"
import type { Presentation } from "./presentation.types"
import { NewDesignQuestionField } from "./new-design-question-field"
import { RejectionNotice } from "./rejection-notice"

/**
 * `AllAtOnce` under the new design: every question of the screen in one form,
 * then the screen's one filled button. Pair it with `renderNewDesignQuestion`.
 */
export const NewDesignAllAtOnce: Presentation = ({
  step,
  questions,
  answers,
  errors,
  formError,
  advanceRejection,
  isBusy,
  onAnswer,
  onContinue,
  continueLabel,
  pendingLabel,
  renderQuestion,
}) => (
  <form
    className="flex flex-col gap-6 wrap-anywhere"
    onSubmit={(event) => {
      event.preventDefault()
      onContinue()
    }}
  >
    {step?.kind === "content" ? step.render : null}

    {questions.map((question) => (
      <NewDesignQuestionField
        key={question.id}
        question={question}
        value={answers[question.id]}
        error={errors[question.id]}
        onAnswer={(value) => onAnswer(question.id, value)}
        renderQuestion={renderQuestion}
      />
    ))}

    {formError ? (
      <div role="alert">
        <FieldError id="form-error">{formError}</FieldError>
      </div>
    ) : null}

    <RejectionNotice
      rejection={advanceRejection}
      errors={errors}
      className="text-support font-bold text-danger"
    />

    <Button type="submit" disabled={isBusy}>
      {isBusy ? pendingLabel : continueLabel}
    </Button>
  </form>
)
