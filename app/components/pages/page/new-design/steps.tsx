import { stegaClean } from "@sanity/client/stega"
import type { PageSection } from "~/business/cms/page.schema"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
import { Block } from "./block"

type Content = Extract<PageSection, { _type: "sideBySide" }>
type Step = Content["items"][number]

const LEADING_NUMBER = /^(\d+)\.\s*/

// "1. Cadastre-se" becomes the number for the texture square and the title
// after it. Matched on the clean title, because the Presentation preview
// appends stega's invisible characters; they stay on the rest, at its end.
const splitNumber = (title: string) => {
  const match = LEADING_NUMBER.exec(stegaClean(title))
  return match
    ? { number: match[1], rest: title.slice(match[0].length) }
    : { number: undefined, rest: title }
}

const StepTitle = ({
  title,
  emoji,
  level,
}: {
  title: string
  emoji?: string | null
  level: 2 | 3
}) => {
  const Heading = level === 2 ? "h2" : "h3"
  const { number, rest } = splitNumber(title)

  return (
    <Heading className="flex items-center gap-3 text-card-title">
      {number && (
        <span
          data-testid="step-number"
          className="relative isolate flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-field text-white"
        >
          {/* The texture as the Malha mock draws it, with no dark shade, on a
              layer of its own so the filter leaves the number alone. */}
          <span
            aria-hidden
            className="absolute inset-0 -z-10 bg-malha saturate-130 brightness-104"
          />
          {number}
        </span>
      )}
      {/* Keeps the number apart from the title in the heading's accessible
          name ("4 Aprovação"); the flex gap does the visual spacing. */}
      {" "}
      {emoji && <span aria-hidden>{emoji}</span>}
      <span>{rest}</span>
    </Heading>
  )
}

const StepCard = ({ step, level }: { step: Step; level: 2 | 3 }) => (
  <div className="flex h-full flex-col gap-4 rounded-card bg-card p-6">
    {step.title && (
      <StepTitle title={step.title} emoji={step.emoji} level={level} />
    )}
    <div className="flex flex-col gap-4">
      <LongRichText value={step.body} />
    </div>
  </div>
)

type StepsProps = {
  content: Content
  followsSideBySide?: boolean
}

// The Lado a lado Section under the new design: its Callouts as steps on the
// card colour, a number from the title on a square of the texture. Its
// Callout colours give way to the system's, which keeps brand colour to the
// texture. Right after another one, it reads as more of the same list.
export const Steps = ({ content, followsSideBySide }: StepsProps) => (
  <Block title={content.title} className={followsSideBySide ? "pt-0" : undefined}>
    <ol className="grid list-none gap-4 pl-0 sm:grid-cols-2 lg:grid-cols-3">
      {content.items.map((step) => (
        <li key={step._key} className="min-w-0 pl-0">
          <StepCard step={step} level={content.title ? 3 : 2} />
        </li>
      ))}
    </ol>
  </Block>
)
