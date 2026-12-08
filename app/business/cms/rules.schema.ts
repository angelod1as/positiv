import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import { calloutColors } from "./callout-colors"
import { calloutPortableTextSchema } from "./content.schema"

export const ruleSchema = zod.object({
  _type: zod.literal("callout"),
  _key: zod.string(),
  emoji: zod.string().nullish(),
  title: zod.string().nullish(),
  body: calloutPortableTextSchema,
  color: zod.enum(calloutColors),
})

export const ruleListSchema = zod.array(ruleSchema)

const partSchema = ruleListSchema.nullish().transform((rules) => rules ?? [])

export const rulesSchema = zod.object({
  generalRules: partSchema,
  agreements: partSchema,
  privateRules: partSchema,
})

export type Rule = z.output<typeof ruleSchema>
export type Rules = z.output<typeof rulesSchema>
