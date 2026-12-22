import type { ReactNode } from "react"
import type { ZodType } from "zod"
import type { CommentMode } from "./commented-answer"

export type Option = {
  label: string
  value: string
}

export type InputSpec =
  | { kind: "text"; placeholder?: string }
  | { kind: "email"; placeholder?: string }
  /**
   * `autoComplete` tells a password manager sign-in from new account, so it
   * belongs to the question rather than to the kind.
   */
  | {
      kind: "password"
      autoComplete?: "current-password" | "new-password"
      placeholder?: string
    }
  /**
   * `prefix` and `suffix` are the unit the number is read in — a currency, a
   * count of people. They belong to the question rather than to the layout: the
   * number means something different without them.
   */
  | {
      kind: "textnumber"
      placeholder?: string
      prefix?: string
      suffix?: string
    }
  | { kind: "textarea"; placeholder?: string }
  | { kind: "date" }
  /**
   * A date and a time in one control. Distinct from `date`, which is the day
   * alone — an event that opens at eight in the morning is not the same answer
   * as the day it opens on.
   */
  | { kind: "datetime" }
  | { kind: "select"; options: Option[] }
  /**
   * Answered with the option's value. With a `comment` other than "none" the
   * answer is `{ choice, comment }` instead, the comment box under the options.
   */
  | { kind: "radio"; options: Option[]; comment?: CommentMode }
  /**
   * `exclusive` names the option that rules the others out — "none of these".
   * Ticking it clears the rest, and ticking any other clears it. Answered
   * `string[]`; with a `comment` other than "none", `{ choices, comment }`.
   */
  | {
      kind: "checkbox"
      options: Option[]
      exclusive?: string
      comment?: CommentMode
    }
  /**
   * A list answered with `string[]`, drawn as pills. With `allowOther` the
   * answer may also be something the list never offered, which arrives in the
   * same array — so a value loaded from elsewhere needs no unpacking.
   */
  | {
      kind: "chips"
      options: Option[]
      allowOther?: boolean
      otherPlaceholder?: string
    }
  /**
   * One box, answered `true` or `false` — `checkbox` is a list answered
   * `string[]`. The prompt is the text beside the box, so the presentation
   * leaves the label to the renderer.
   */
  | { kind: "boolean" }
  /**
   * A statement rated on the fixed five-point scale, answered `LikertAnswer`:
   * the point picked and an optional comment, absent when left empty. `theme`
   * names the group the statement belongs to, drawn above it by the
   * presentation. The comment box is optional unless `comment` says otherwise.
   */
  | { kind: "likert"; theme?: string; comment?: CommentMode }
  /**
   * Avaliação: a score from 1 (Muito ruim) to 5 (Excelente), answered
   * `RatingAnswer`. Like the Likert, the comment box is optional unless
   * `comment` says otherwise.
   */
  | { kind: "rating"; comment?: CommentMode }
  /**
   * A year, answered `YearAnswer`. With `optOut` the person may tick a box
   * saying the question does not apply, answered `{ none: true }`.
   */
  | { kind: "year"; optOut?: { label: string } }

export type Question = {
  id: string
  prompt: string
  help?: string
  /**
   * Formatted text under the prompt that explains the question — paragraphs,
   * lists, links — where `help` is a single plain line. It is never an answer.
   * Only `OneAtATime` draws it so far, the one presentation that needs it.
   */
  description?: ReactNode
  input: InputSpec
  schema: ZodType
  /**
   * Runs after `schema` passes, with every answer in the run, for a question
   * whose validity depends on another — confirming a password, closing a date
   * range. Null means there is nothing to say.
   */
  refine?: (value: unknown, answers: Answers) => ValidationResult | null
}

export type Answers = Record<string, unknown>

export type ValidationResult = { ok: true } | { ok: false; message: string }
