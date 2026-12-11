import { zod } from "~/lib/helpers/zod"
import { type AnswerRules, commentedAnswerSchema } from "./commented-answer"

/** Avaliação: a score from 1 (Muito ruim) to 5 (Excelente). */
export const RATING_SCORES = [1, 2, 3, 4, 5] as const

export type RatingScore = (typeof RATING_SCORES)[number]

export type RatingAnswer = { score?: RatingScore; comment?: string }

const scoreSchema = zod.union(RATING_SCORES.map((score) => zod.literal(score)))

export const ratingSchema = (rules: AnswerRules) =>
  commentedAnswerSchema("score", scoreSchema, rules)
