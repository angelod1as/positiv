import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import { duplicateKeys, LIKERT_KEY_PATTERN } from "./likert-key"

// Questions and options are keyed like Likert statements: answers are stored
// against the key, so it never changes once published.
const keySchema = zod.string().regex(LIKERT_KEY_PATTERN)

const textSchema = zod
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, { error: "cannot be blank" })

const uniqueKeys =
  (what: string) => (entries: { key: string }[], context: z.RefinementCtx) => {
    const repeated = duplicateKeys(entries.map(({ key }) => key))
    if (repeated.length > 0) {
      context.addIssue({
        code: "custom",
        message: `${what} share a key: ${repeated.join(", ")}`,
      })
    }
  }

const optionSchema = zod.object({ key: keySchema, label: textSchema })

const base = {
  key: keySchema,
  text: textSchema,
  required: zod.boolean(),
}

// The runtime reads these as a CommentMode: no comment is "none" (a Likert
// or rating left without one would draw an optional box), a comment is
// "optional" or, with commentRequired, "required" — even when the answer
// itself may be skipped. A text question has neither.
const commentSettings = {
  hasComment: zod.boolean(),
  commentRequired: zod.boolean(),
}

const questionSchema = zod.discriminatedUnion("answerType", [
  zod.object({
    ...base,
    ...commentSettings,
    answerType: zod.enum(["rating", "likert"]),
  }),
  zod.object({
    ...base,
    ...commentSettings,
    answerType: zod.enum(["single", "multiple"]),
    options: zod.array(optionSchema).min(2).superRefine(uniqueKeys("options")),
  }),
  zod.object({ ...base, answerType: zod.literal("text") }),
]).refine(
  (question) =>
    question.answerType === "text" ||
    !question.commentRequired ||
    question.hasComment,
  { error: "a required comment needs hasComment" },
)

export const postEventSurveySchema = zod.object({
  questions: zod
    .array(questionSchema)
    .min(1)
    .superRefine(uniqueKeys("questions")),
})

export type PostEventSurvey = z.output<typeof postEventSurveySchema>

export type SurveyQuestion = PostEventSurvey["questions"][number]
