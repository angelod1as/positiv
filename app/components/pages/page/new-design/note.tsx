import type { PageSection } from "~/business/cms/page.schema"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
import { Block } from "./block"

type Content = Extract<PageSection, { _type: "callout" }>

type NoteProps = {
  content: Content
  headingLevel?: 2 | 3
}

// A Callout under the new design: on the card colour, a strip of the texture
// down its side. Its colour gives way to the system's, which keeps brand
// colour to the texture, as the steps do.
export const Note = ({ content, headingLevel = 2 }: NoteProps) => {
  const Heading = headingLevel === 2 ? "h2" : "h3"

  return (
    <div role="note" className="flex h-full gap-4 rounded-card bg-card p-6">
      <span aria-hidden className="w-1 shrink-0 rounded-full bg-malha" />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {content.title && (
          <div className="flex gap-2 font-dm text-card-title font-black">
            {content.emoji && <span aria-hidden>{content.emoji}</span>}
            <Heading className="text-card-title">{content.title}</Heading>
          </div>
        )}
        <div className="flex gap-2">
          {!content.title && content.emoji && (
            <span aria-hidden className="shrink-0">
              {content.emoji}
            </span>
          )}
          <div className="flex max-w-prose min-w-0 flex-1 flex-col gap-4 [&_:is(p,li)_a]:font-bold">
            <LongRichText value={content.body} />
          </div>
        </div>
      </div>
    </div>
  )
}

type NoteSectionProps = NoteProps & {
  followsCallout?: boolean
}

// Right after another Callout it drops its top space, so a run of them reads
// as one group.
export const NoteSection = ({
  content,
  headingLevel,
  followsCallout,
}: NoteSectionProps) => (
  <Block className={followsCallout ? "pt-0" : undefined}>
    <div className="max-w-3xl">
      <Note content={content} headingLevel={headingLevel} />
    </div>
  </Block>
)
