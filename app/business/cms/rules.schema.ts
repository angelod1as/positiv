import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import { calloutColors } from "./callout-colors"
import {
  calloutPortableTextSchema,
  longPortableTextSchema,
} from "./content.schema"

// The rules were written as a title and a text; WEB-124 made each one a
// Callout. Until the old rules are gone from production, a part may hold both.
const writtenRuleSchema = zod.object({
  _type: zod.literal("rule").optional(),
  _key: zod.string(),
  title: zod.string(),
  body: longPortableTextSchema,
  highlight: zod
    .object({
      title: zod.string().nullish(),
      body: longPortableTextSchema,
    })
    .nullish(),
})

const ruleCalloutSchema = zod.object({
  _type: zod.literal("callout"),
  _key: zod.string(),
  emoji: zod.string().nullish(),
  title: zod.string().nullish(),
  body: calloutPortableTextSchema,
  color: zod.enum(calloutColors),
})

export const ruleSchema = zod.union([ruleCalloutSchema, writtenRuleSchema])

export const ruleListSchema = zod.array(ruleSchema)

const partSchema = ruleListSchema.nullish().transform((rules) => rules ?? [])

export const rulesSchema = zod.object({
  generalRules: partSchema,
  agreements: partSchema,
  privateRules: partSchema,
})

export type Rule = z.output<typeof ruleSchema>
export type Rules = z.output<typeof rulesSchema>
