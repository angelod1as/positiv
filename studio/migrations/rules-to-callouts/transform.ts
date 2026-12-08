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

  const isTrailing = (part: string) => part.trim() === "" || isSingleEmoji(part)
  while (parts.length > 0 && isTrailing(parts.at(-1)!)) parts.pop()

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

type Span = { marks?: string[]; [field: string]: unknown }

function italic(block: Block) {
  return {
    ...block,
    _key: `destaque-${block._key}`,
    children: ((block.children ?? []) as Span[]).map((span) => ({
      ...span,
      marks: [...(span.marks ?? []).filter((mark) => mark !== "em"), "em"],
    })),
  }
}

// A rule's highlight has no place of its own in a Callout: it closes the
// rule's text, its title and its paragraphs in italics.
function highlightBlocks(highlight: Rule["highlight"]): Block[] {
  if (!highlight?.body?.length) return []

  const title = highlight.title
    ? [
        italic({
          _type: "block",
          _key: "titulo",
          style: "normal",
          markDefs: [],
          children: [
            {
              _type: "span",
              _key: "destaque-titulo-s",
              text: highlight.title,
              marks: [],
            },
          ],
        }),
      ]
    : []

  return [...title, ...calloutBody(highlight.body).map(italic)]
}

function calloutFromRule(rule: Rule): Callout {
  const { emoji, title } = splitTitle(rule.title ?? "")
  return definedFields({
    _type: "callout" as const,
    _key: rule._key,
    emoji,
    title,
    body: [...calloutBody(rule.body ?? []), ...highlightBlocks(rule.highlight)],
    color: "neutral" as const,
  })
}

// Each rule becomes a neutral Callout. Anything else in the list, a Callout
// already, stays as it is.
export function calloutsFromRules(items: Item[]) {
  return items.map((item) =>
    item._type === "rule" ? calloutFromRule(item as Rule) : item,
  )
}

export function holdsRules(items: unknown): items is Item[] {
  return (
    Array.isArray(items) &&
    items.some((item: Item | null) => item?._type === "rule")
  )
}
