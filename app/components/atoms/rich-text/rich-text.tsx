import {
  PortableText as PortableTextRenderer,
  type PortableTextComponents,
  type PortableTextMarkComponent,
} from "@portabletext/react"
import type { ReactNode } from "react"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import type {
  LongPortableText,
  PortableText,
  SectionPortableText,
  TextButton,
} from "~/business/cms/content.schema"
import { TextButtonRow } from "./text-button"

type LinkMark = { _type: "link"; href?: string }

const LinkMarkComponent: PortableTextMarkComponent<LinkMark> = ({
  value,
  children,
}) => <ContentLink href={value?.href}>{children}</ContentLink>

const MARKS: PortableTextComponents["marks"] = {
  strong: ({ children }) => <strong>{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  link: LinkMarkComponent,
}

const BLOCK_COMPONENTS: PortableTextComponents = {
  block: { normal: ({ children }) => <p>{children}</p> },
  marks: MARKS,
}

const INLINE_COMPONENTS: PortableTextComponents = {
  block: { normal: ({ children }) => <>{children}</> },
  marks: MARKS,
}

type ButtonRow = {
  _type: "buttonRow"
  _key: string
  buttons: TextButton[]
  atEnd: boolean
}

const TYPES: PortableTextComponents["types"] = {
  buttonRow: ({ value }: { value: ButtonRow }) => (
    <TextButtonRow buttons={value.buttons} atEnd={value.atEnd} />
  ),
}

const LONG_COMPONENTS: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p>{children}</p>,
    h2: ({ children }) => (
      <h2 className="mt-6 text-2xl first:mt-0">{children}</h2>
    ),
    subtitle1: ({ children }) => (
      <p className="text-lg text-muted-foreground [:is(h2,h3,h4)+&]:-mt-6">
        {children}
      </p>
    ),
    h3: ({ children }) => (
      <h3 className="mt-6 text-xl first:mt-0">{children}</h3>
    ),
    subtitle2: ({ children }) => (
      <p className="text-base text-muted-foreground [:is(h2,h3,h4)+&]:-mt-6">
        {children}
      </p>
    ),
    h4: ({ children }) => (
      <h4 className="mt-6 text-lg first:mt-0">{children}</h4>
    ),
    subtitle3: ({ children }) => (
      <p className="text-base text-muted-foreground [:is(h2,h3,h4)+&]:-mt-6">
        {children}
      </p>
    ),
    blockquote: ({ children }) => <blockquote>{children}</blockquote>,
  },
  list: {
    bullet: ({ children }) => <ul className="list-disc pl-6">{children}</ul>,
    number: ({ children }) => <ol>{children}</ol>,
  },
  listItem: ({ children }) => <li>{children}</li>,
  marks: MARKS,
  types: TYPES,
}

const withoutBlankBlocks = <Block extends SectionPortableText[number]>(
  value: Block[],
): Block[] =>
  value.filter(
    (block) =>
      block._type === "textButton" ||
      block.children.some((span) => span.text.trim() !== ""),
  )

// Consecutive Botões share one row.
const withButtonRows = (value: SectionPortableText) =>
  value.reduce<(LongPortableText[number] | ButtonRow)[]>((items, item) => {
    const last = items.at(-1)
    if (item._type !== "textButton") return [...items, item]
    if (last?._type === "buttonRow") {
      return [
        ...items.slice(0, -1),
        { ...last, buttons: [...last.buttons, item] },
      ]
    }
    return [
      ...items,
      { _type: "buttonRow", _key: item._key, buttons: [item], atEnd: false },
    ]
  }, [])

const withClosingRow = (items: ReturnType<typeof withButtonRows>) => {
  const last = items.at(-1)
  return last?._type === "buttonRow"
    ? [...items.slice(0, -1), { ...last, atEnd: true }]
    : items
}


type RichTextProps = {
  value: PortableText
  inline?: boolean
}

export const RichText = ({
  value,
  inline = false,
}: RichTextProps): ReactNode => (
  <PortableTextRenderer
    value={withoutBlankBlocks(value)}
    components={inline ? INLINE_COMPONENTS : BLOCK_COMPONENTS}
  />
)

// Lists without markers of their own, for a layout that draws them, as it
// does for Markdown copy.
const LONG_BARE_LIST_COMPONENTS: PortableTextComponents = {
  ...LONG_COMPONENTS,
  types: TYPES,
  list: {
    bullet: ({ children }) => <ul>{children}</ul>,
    number: ({ children }) => <ol>{children}</ol>,
  },
}

type LongRichTextProps = {
  value: SectionPortableText
  bareLists?: boolean
}

export const LongRichText = ({
  value,
  bareLists = false,
}: LongRichTextProps): ReactNode => (
  <PortableTextRenderer
    value={withClosingRow(withButtonRows(withoutBlankBlocks(value)))}
    components={bareLists ? LONG_BARE_LIST_COMPONENTS : LONG_COMPONENTS}
  />
)
