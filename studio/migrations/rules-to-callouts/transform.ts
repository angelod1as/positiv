import { isSingleEmoji } from "../../schemas/sections/callout"

type Block = { style?: string; [field: string]: unknown }

type Item = { _type?: string; _key: string; [field: string]: unknown }

type Rule = Item & {
  title?: string
  body?: Block[]
  highlight?: { title?: string | null; body?: Block[] | null } | null
}

export type Callout = {
  _type: "callout"
  _key: string
  emoji?: string
  title?: string
  body: Block[]
  color: "neutral"
}

function graphemes(text: string) {
  return [
    ...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(text),
  ].map(({ segment }) => segment)
}

// A rule's title carries an emoji at each end, as "⏰ Pontualidade 🕐". The
// leading one becomes the Callout's emoji; the trailing one has no place in a
// Callout and is dropped.
export function splitTitle(text: string) {
  const parts = graphemes(text.trim())
  const emoji = parts[0] && isSingleEmoji(parts[0]) ? parts[0] : undefined
  if (emoji) parts.shift()

  while (parts.length > 0 && (parts.at(-1)!.trim() === "" || isSingleEmoji(parts.at(-1)!))) {
    parts.pop()
  }

  const title = parts.join("").trim()
  return { emoji, title: title || undefined }
}

// A Callout's text holds only paragraphs and lists: headings and quotes become
// paragraphs, words kept.
function calloutBody(blocks: Block[]) {
  return blocks.map((block) =>
    block.style === "normal" ? block : { ...block, style: "normal" },
  )
}

function definedFields<T extends Record<string, unknown>>(object: T) {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined),
  ) as T
}

function calloutsFromRule(rule: Rule): Callout[] {
  const { emoji, title } = splitTitle(rule.title ?? "")
  const callouts: Callout[] = [
    definedFields({
      _type: "callout" as const,
      _key: rule._key,
      emoji,
      title,
      body: calloutBody(rule.body ?? []),
      color: "neutral" as const,
    }),
  ]

  const highlight = rule.highlight
  if (highlight?.body?.length) {
    callouts.push(
      definedFields({
        _type: "callout" as const,
        _key: `${rule._key}-destaque`,
        title: highlight.title || undefined,
        body: calloutBody(highlight.body),
        color: "neutral" as const,
      }),
    )
  }

  return callouts
}

// Each rule becomes a neutral Callout, its highlight a second one right after
// it. Anything else in the list, a Callout already, stays as it is.
export function calloutsFromRules(items: Item[]) {
  return items.flatMap((item) =>
    item._type === "rule" ? calloutsFromRule(item as Rule) : [item],
  )
}

export function holdsRules(items: unknown): items is Item[] {
  return (
    Array.isArray(items) &&
    items.some((item: Item | null) => item?._type === "rule")
  )
}
