import { fieldBoxClassName, fieldLabelClassName } from "~/components/design/field"
import { Label } from "~/components/ui/label"
import { TextArea } from "~/components/ui/textarea"
import { commentCopy } from "~/copy/forms"
import type { CommentMode } from "./commented-answer"

/**
 * The box under an answer that takes a comment. Writing in it keeps the rest
 * of the answer; erasing it drops the comment rather than keeping "".
 */
export function CommentField<Answer extends { comment?: string }>({
  id,
  mode,
  answer,
  onChange,
  newDesign = false,
}: {
  id: string
  mode: CommentMode
  answer: Answer
  onChange: (value: unknown) => void
  /** Draws the new design's label and box. */
  newDesign?: boolean
}) {
  if (mode === "none") return null

  const label =
    mode === "required" ? commentCopy.requiredLabel : commentCopy.optionalLabel
  const write = (comment: string) => {
    const { comment: _erased, ...rest } = answer
    onChange(comment === "" ? rest : { ...rest, comment })
  }

  if (newDesign) {
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className={fieldLabelClassName}>
          {label}
        </label>
        <textarea
          id={id}
          rows={3}
          className={`${fieldBoxClassName} py-3`}
          value={answer.comment ?? ""}
          onChange={(event) => write(event.target.value)}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="mb-0 text-muted-foreground">
        {mode === "required"
          ? commentCopy.requiredLabel
          : commentCopy.optionalLabel}
      </Label>
      <TextArea
        id={id}
        value={answer.comment ?? ""}
        onChange={(event) => {
          const { comment: _erased, ...rest } = answer
          const comment = event.target.value
          onChange(comment === "" ? rest : { ...rest, comment })
        }}
      />
    </div>
  )
}
