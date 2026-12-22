import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import { longPortableTextSchema } from "./content.schema"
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

// Optional formatted text: absent, or a text with something in it. An
// emptied field or one holding only blank lines reads as absent, so it never
// takes the survey down nor draws an empty screen.
const isBlank = (value: unknown) =>
  Array.isArray(value) &&
  value.every(
    (block: { _type?: unknown; children?: { text?: unknown }[] }) =>
      block._type === "block" &&
      (block.children ?? []).every(
        (span) => typeof span.text !== "string" || span.text.trim() === "",
      ),
  )

const optionalBlocks = zod.preprocess(
  (value) => (value === null || isBlank(value) ? undefined : value),
  longPortableTextSchema.optional(),
)

const optionalTitle = zod
  .string()
  .nullish()
  .transform((title) => (title?.trim() ? title : undefined))

const base = {
  key: keySchema,
  text: textSchema,
  required: zod.boolean(),
  // Supporting text under the question, which no answer carries.
  description: optionalBlocks,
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

// Text read between the questions: it asks nothing, so it holds no key. A
// block left with neither title nor text is dropped rather than taking the
// survey down.
const textBlockSchema = zod
  .object({
    _type: zod.literal("surveyTextBlock"),
    id: zod.string().min(1),
    title: optionalTitle,
    body: optionalBlocks,
  })
  .transform(({ id, title, body }) => ({ kind: "text" as const, id, title, body }))

const openingSchema = zod
  .object({ title: optionalTitle, body: optionalBlocks })
  .nullish()
  .transform((opening) =>
    opening && (opening.title || opening.body) ? opening : null,
  )

const isQuestion = (
  entry: z.output<typeof textBlockSchema> | z.output<typeof questionSchema>,
): entry is z.output<typeof questionSchema> => !("kind" in entry)

export const postEventSurveySchema = zod
  .object({
    opening: openingSchema,
    // Named after the questions it first held; text blocks sit among them.
    questions: zod.array(zod.union([textBlockSchema, questionSchema])),
  })
  .superRefine(({ questions: entries }, context) => {
    const questions = entries.filter(isQuestion)
    if (questions.length === 0) {
      context.addIssue({
        code: "custom",
        message: "the survey asks nothing",
        path: ["questions"],
      })
    }
    uniqueKeys("questions")(questions, context)
  })
  .transform(({ opening, questions: entries }) => ({
    opening,
    items: entries
      .filter((entry) => isQuestion(entry) || entry.title || entry.body)
      .map((entry) =>
        isQuestion(entry)
          ? { kind: "question" as const, question: entry }
          : entry,
      ),
    questions: entries.filter(isQuestion),
  }))

export type PostEventSurvey = z.output<typeof postEventSurveySchema>

export type SurveyQuestion = PostEventSurvey["questions"][number]

export type SurveyItem = PostEventSurvey["items"][number]

export type SurveyTextBlock = Extract<SurveyItem, { kind: "text" }>

export type SurveyOpening = NonNullable<PostEventSurvey["opening"]>
