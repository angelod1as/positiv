import type { PageSection } from "~/business/cms/page.schema"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
import { cn } from "~/lib/utils"

type Content = Extract<PageSection, { _type: "callout" }>

// Listed whole so Tailwind finds every class. --button-accent colours a Botão
// in the Callout's text, with text that reads on it; a neutral Callout
// leaves the Botão in the primary colour.
const COLORS: Record<Content["color"], string> = {
  purple:
    "border-purple bg-purple/10 [--button-accent:var(--color-purple)] [--button-accent-foreground:white]",
  blue: "border-blue bg-blue/10 [--button-accent:var(--color-blue)] [--button-accent-foreground:white]",
  green:
    "border-green bg-green/10 [--button-accent:var(--color-green)] [--button-accent-foreground:black]",
  lightgreen:
    "border-lightgreen bg-lightgreen/10 [--button-accent:var(--color-lightgreen)] [--button-accent-foreground:black]",
  yellow:
    "border-yellow bg-yellow/10 [--button-accent:var(--color-yellow)] [--button-accent-foreground:black]",
  red: "border-red bg-red/10 [--button-accent:var(--color-red)] [--button-accent-foreground:white]",
  neutral: "border-border bg-muted/40",
}

type CalloutProps = {
  content: Content
  headingLevel?: 2 | 3
}

const Emoji = ({ emoji }: { emoji: string }) => (
  <span aria-hidden className="shrink-0">
    {emoji}
  </span>
)

export const Callout = ({ content, headingLevel = 2 }: CalloutProps) => {
  const Heading = headingLevel === 2 ? "h2" : "h3"
  const body = (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <LongRichText value={content.body} />
    </div>
  )

  return (
    <div
      role="note"
      className={cn(
        "flex h-full flex-col gap-2 rounded-xl border-2 p-5",
        COLORS[content.color],
      )}
    >
      {content.title ? (
        <>
          <div className="flex gap-2 text-lg leading-snug">
            {content.emoji && <Emoji emoji={content.emoji} />}
            <Heading className="border-0 pb-0 text-lg font-bold leading-snug">
              {content.title}
            </Heading>
          </div>
          {body}
        </>
      ) : content.emoji ? (
        <div className="flex flex-1 gap-2">
          <Emoji emoji={content.emoji} />
          {body}
        </div>
      ) : (
        body
      )}
    </div>
  )
}

type CalloutSectionProps = CalloutProps & {
  followsCallout?: boolean
}

export const CalloutSection = ({
  content,
  headingLevel,
  followsCallout,
}: CalloutSectionProps) => (
  <section
    className={cn("w-full px-4 py-8 md:px-6", followsCallout && "pt-0")}
  >
    <div className="mx-auto max-w-3xl">
      <Callout content={content} headingLevel={headingLevel} />
    </div>
  </section>
)
