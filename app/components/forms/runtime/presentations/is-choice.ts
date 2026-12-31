import type { Question } from "~/components/forms/runtime/question.types"

/**
 * A radio, checkbox, chip, Likert, rating or year question is a group rather
 * than one labelable control, so htmlFor has nothing to point at and the
 * prompt reaches the group through aria-labelledby.
 */
export const isChoice = (question: Question) =>
  question.input.kind === "radio" ||
  question.input.kind === "checkbox" ||
  question.input.kind === "chips" ||
  question.input.kind === "likert" ||
  question.input.kind === "rating" ||
  question.input.kind === "year"
