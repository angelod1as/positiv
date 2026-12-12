import type { ZodType } from "zod"
import { zod } from "~/lib/helpers/zod"
import { commentCopy, likertCopy } from "~/copy/forms"

/**
 * Whether a question draws a comment box under its answer, and whether the
 * box must be filled. A comment answers next to the answer, in the same
 * value: `{ <key>: answer, comment }`.
 */
export type CommentMode = "none" | "optional" | "required"

export type AnswerRules = {
  /** Whether the question must be answered before moving on. */
  required: boolean
  comment: CommentMode
}

const COMMENT_MAX = 5000

/**
 * An answer kept under `key`, with the comment beside it. Any combination of
 * the two rules holds: a question may be skipped while its comment is still
 * asked for. With nothing required, a question nobody touched is accepted.
 */
export function commentedAnswerSchema<Key extends string>(
  key: Key,
  answer: ZodType,
  { required, comment }: AnswerRules,
) {
  const missing = required ? likertCopy.choiceRequired : commentCopy.required

  const shape = zod
    .strictObject(
      {
        [key]: answer.optional(),
        ...(comment === "none"
          ? {}
          : {
              comment: zod
                .string()
                .max(COMMENT_MAX, commentCopy.tooLong)
                .optional(),
            }),
      },
      { message: missing },
    )
    // Checked on the whole answer, so a missing part says what is missing
    // rather than the generic "required" a missing key gets.
    .superRefine((value: Record<string, unknown>, context) => {
      // Choices unticked one by one leave an empty list, not an answer.
      const answered = value[key]
      if (
        required &&
        (answered === undefined ||
          (Array.isArray(answered) && answered.length === 0))
      ) {
        context.addIssue({
          code: "custom",
          message: likertCopy.choiceRequired,
          path: [key],
        })
      }
      const written = value.comment
      if (
        comment === "required" &&
        (typeof written !== "string" || written.trim().length === 0)
      ) {
        context.addIssue({
          code: "custom",
          message: commentCopy.required,
          path: ["comment"],
        })
      }
    })

  return required || comment === "required" ? shape : shape.optional()
}
