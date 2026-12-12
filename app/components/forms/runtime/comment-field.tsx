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
}: {
  id: string
  mode: CommentMode
  answer: Answer
  onChange: (value: unknown) => void
}) {
  if (mode === "none") return null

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
