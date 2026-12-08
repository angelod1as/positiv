import type { PageSection } from "~/business/cms/page.schema"
import { cn } from "~/lib/utils"
import { Callout } from "./callout-section"
import { SectionTitle } from "./section-title"

type Content = Extract<PageSection, { _type: "sideBySide" }>

// From a tablet up the grid has 24 columns, which a row of 4, 3, 2 or 1 splits
// evenly. Callouts are spread over as few rows as the limit allows, as evenly
// as they go, the fuller rows first: 7 at four a row is 4 + 3. Every Callout
// is as wide as one in the fullest row, and a shorter row starts where it sits
// centred.
const COLUMNS = 24
const WIDE_MOST = 4
const TABLET_MOST = 3

const rowSizes = (count: number, most: number) => {
  const rows = Math.ceil(count / most)
  const base = Math.floor(count / rows)
  return Array.from(
    { length: rows },
    (_, row) => base + (row < count % rows ? 1 : 0),
  )
}

const placements = (count: number, most: number) => {
  const sizes = rowSizes(count, most)
  const span = COLUMNS / sizes[0]
  return sizes.flatMap((size) =>
    Array.from({ length: size }, (_, index) => ({
      span,
      start:
        index === 0 && size < sizes[0]
          ? (COLUMNS - size * span) / 2 + 1
          : undefined,
    })),
  )
}

// Listed whole so Tailwind finds every class. They hold every span and start
// placements() yields for WIDE_MOST and TABLET_MOST: change those, update these.
const WIDE_SPAN: Record<number, string> = {
  6: "lg:col-span-6",
  8: "lg:col-span-8",
  12: "lg:col-span-12",
  24: "lg:col-span-24",
}
const WIDE_START: Record<number, string> = {
  4: "lg:col-start-4",
  5: "lg:col-start-5",
  7: "lg:col-start-7",
  9: "lg:col-start-9",
  10: "lg:col-start-10",
}
const TABLET_SPAN: Record<number, string> = {
  8: "sm:max-lg:col-span-8",
  12: "sm:max-lg:col-span-12",
  24: "sm:max-lg:col-span-24",
}
const TABLET_START: Record<number, string> = {
  5: "sm:max-lg:col-start-5",
  7: "sm:max-lg:col-start-7",
  9: "sm:max-lg:col-start-9",
}

type SideBySideSectionProps = {
  content: Content
  followsSideBySide?: boolean
}

export const SideBySideSection = ({
  content,
  followsSideBySide,
}: SideBySideSectionProps) => {
  const count = content.items.length
  const wide = placements(count, WIDE_MOST)
  const tablet = placements(count, TABLET_MOST)

  return (
    // Right after another Lado-a-lado, an untitled one reads as more rows of
    // the same grid, so the gap between them is the gap between Callouts:
    // the previous section's pb-8 less -mt-4 leaves the grid's gap-4.
    <section
      className={cn(
        "w-full px-4 py-8 md:px-6",
        followsSideBySide && "pt-0",
        followsSideBySide && !content.title && "-mt-4",
      )}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-8">
        {content.title && <SectionTitle>{content.title}</SectionTitle>}
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-24">
          {content.items.map((item, index) => (
            <li
              key={item._key}
              className={cn(
                "min-w-0",
                TABLET_SPAN[tablet[index].span],
                tablet[index].start && TABLET_START[tablet[index].start],
                WIDE_SPAN[wide[index].span],
                wide[index].start && WIDE_START[wide[index].start],
              )}
            >
              <Callout content={item} headingLevel={content.title ? 3 : 2} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
