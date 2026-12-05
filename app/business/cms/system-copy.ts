import { stegaClean } from "@sanity/client/stega"
import type { z } from "zod"
import { zod } from "~/lib/helpers/zod"
import {
  type LongPortableText,
  longPortableTextSchema,
  type PortableText,
  portableTextSchema,
} from "./content.schema"
import { paragraphBlocks } from "./paragraphs"
import { splitVariables, unknownVariables } from "./placeholders"
import type { SystemCopyField, SystemCopyPage } from "./system-copy-pages"

export type SystemText =
  | { format: "plain"; text: string }
  | { format: "markdown"; text: string }
  | { format: "blocks"; blocks: PortableText }
  | { format: "longBlocks"; blocks: LongPortableText }

export type SystemCopy<Key extends string> = Record<Key, SystemText>

export type ResolvedSystemCopy<Key extends string> = {
  copy: SystemCopy<Key>
  published: boolean
  problems: string[]
}

type KeyOf<Page extends SystemCopyPage> = Extract<
  keyof Page["fallback"],
  string
>

const keysOf = <Page extends SystemCopyPage>(page: Page) =>
  Object.keys(page.fields) as KeyOf<Page>[]

export function systemCopyQuery(page: SystemCopyPage): string {
  return `*[_id == "${page.documentId}"][0]{ ${keysOf(page).join(", ")} }`
}

export function fallbackSystemCopy<Page extends SystemCopyPage>(
  page: Page,
): SystemCopy<KeyOf<Page>> {
  return Object.fromEntries(
    keysOf(page).map((key) => [
      key,
      {
        format: page.fields[key].format === "plain" ? "plain" : "markdown",
        text: page.fallback[key],
      },
    ]),
  ) as SystemCopy<KeyOf<Page>>
}

// Paragraphs are joined by a blank line, so a {{token}} is never fabricated by
// gluing two of them end to end.
const blockText = (blocks: PortableText | LongPortableText) =>
  blocks
    .map((block) => block.children.map((span) => span.text).join(""))
    .join("\n\n")

const knownVariables = (text: string, field: SystemCopyField) =>
  unknownVariables(text, field.variables).length === 0

const unknownVariableError =
  "uses a {{variable}} outside the field's documented set"

// Draft reads carry invisible stega characters for the Presentation overlay:
// the checks run on the clean text, and the value keeps its encoding.
function fieldSchema(field: SystemCopyField): z.ZodType<SystemText> {
  if (field.format === "plain") {
    return zod
      .string()
      .refine((text) => stegaClean(text).trim().length > 0, {
        error: "cannot be blank",
      })
      .refine((text) => knownVariables(stegaClean(text), field), {
        error: unknownVariableError,
      })
      .transform((text) => ({ format: "plain" as const, text }))
  }

  if (field.format === "long") {
    return longPortableTextSchema
      .refine((blocks) => stegaClean(blockText(blocks)).trim().length > 0, {
        error: "cannot be blank",
      })
      .refine((blocks) => knownVariables(stegaClean(blockText(blocks)), field), {
        error: unknownVariableError,
      })
      .refine((blocks) => splitVariables(stegaClean(blocks)).length === 0, {
        error: "has a {{variable}} split across formatted spans",
      })
      .transform((blocks) => ({ format: "longBlocks" as const, blocks }))
  }

  // A plain text saved before its field became formatted: its blank lines are
  // its paragraphs.
  const blocks = zod.preprocess(
    (value) => (typeof value === "string" ? paragraphBlocks(value) : value),
    portableTextSchema,
  )

  return blocks
    .refine((blocks) => stegaClean(blockText(blocks)).trim().length > 0, {
      error: "cannot be blank",
    })
    .refine((blocks) => knownVariables(stegaClean(blockText(blocks)), field), {
      error: unknownVariableError,
    })
    .refine((blocks) => splitVariables(stegaClean(blocks)).length === 0, {
      error: "has a {{variable}} split across formatted spans",
    })
    .transform((blocks) => ({ format: "blocks" as const, blocks }))
}

// A text a document does not have yet - one that joined a document predating
// it, or one added to a page after its document was written - stays missing
// until the migration runs again: that gap is expected, not an invalid text.
export function systemCopyContract(page: SystemCopyPage) {
  return zod.object(
    Object.fromEntries(
      keysOf(page).map((key) => [key, fieldSchema(page.fields[key]).nullish()]),
    ),
  )
}

// Each field is parsed on its own, so one invalid text falls back to its code
// copy without taking the rest of the page's texts down with it.
export function resolveSystemCopy<Page extends SystemCopyPage>(
  page: Page,
  document: unknown,
): ResolvedSystemCopy<KeyOf<Page>> {
  const fallback = fallbackSystemCopy(page)
  if (document === null || typeof document !== "object") {
    return { copy: fallback, published: false, problems: [] }
  }

  const fields = document as Record<string, unknown>
  const problems: string[] = []
  const copy = Object.fromEntries(
    keysOf(page).map((key) => {
      if (fields[key] === null || fields[key] === undefined) {
        return [key, fallback[key]]
      }
      const result = fieldSchema(page.fields[key]).safeParse(fields[key])
      if (result.success) return [key, result.data]
      problems.push(
        `The ${page.title} system copy field ${key} failed validation: ${zod.prettifyError(result.error)}`,
      )
      return [key, fallback[key]]
    }),
  ) as SystemCopy<KeyOf<Page>>

  return { copy, published: true, problems }
}

const variablePattern = /\{\{([^{}]*)\}\}/g

const fill = (text: string, values: Record<string, string>) =>
  text.replace(variablePattern, (token, raw: string) => {
    const name = raw.trim()
    return Object.hasOwn(values, name) ? values[name] : token
  })

export function withValues(
  value: SystemText,
  values: Record<string, string>,
): SystemText {
  if (value.format === "plain" || value.format === "markdown") {
    return { ...value, text: fill(value.text, values) }
  }
  const filled = <Block extends LongPortableText[number]>(blocks: Block[]) =>
    blocks.map((block) => ({
      ...block,
      children: block.children.map((span) => ({
        ...span,
        text: fill(span.text, values),
      })),
    }))
  return value.format === "blocks"
    ? { format: "blocks", blocks: filled(value.blocks) }
    : { format: "longBlocks", blocks: filled(value.blocks) }
}

export function systemCopyText(value: SystemText): string {
  return value.format === "plain" || value.format === "markdown"
    ? value.text
    : blockText(value.blocks)
}
