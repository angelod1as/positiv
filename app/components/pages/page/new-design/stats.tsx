import type { PageSection } from "~/business/cms/page.schema"
import { homepageCopy } from "~/copy/homepage"
import { cn } from "~/lib/utils"
import {
  formatStatChange,
  formatStatValue,
  headlineSize,
} from "../sections/format-stat"
import { Block } from "./block"

type Content = Extract<PageSection, { _type: "statsSection" }>
type Card = Content["cards"][number]
type CardOf<Type extends Card["_type"]> = Extract<Card, { _type: Type }>

type StatsProps = {
  content: Content
  followsText?: boolean
}

// The Números Section under the new design: each card on the card colour, the
// value in DM Sans Black in the text colour (no brand colour in numbers), the
// rows starting on the left of the column. Right under the text that opens
// it, the text's own space is the whole gap.
export const Stats = ({ content, followsText }: StatsProps) => (
  <Block title={content.title} className={followsText ? "pt-0" : undefined}>
    <ul className="grid list-none gap-4 pl-0 sm:grid-cols-2 lg:grid-cols-3">
      {content.cards.map((card) => (
        <li
          key={card._key}
          className="flex min-w-0 flex-col gap-4 rounded-card bg-card p-6"
        >
          <StatCard card={card} />
        </li>
      ))}
    </ul>
  </Block>
)

const StatCard = ({ card }: { card: Card }) => {
  switch (card._type) {
    case "statNumber":
      return (
        <Headline caption={card.caption}>
          {formatStatValue(card.value, card.unit)}
        </Headline>
      )
    case "statRange":
      return <Range card={card} />
    case "statComparison":
      return <Comparison card={card} />
  }
}

const Headline = ({
  label,
  caption,
  children,
}: {
  label?: string
  caption: string
  children: string
}) => (
  <div className="flex flex-col gap-2">
    {label && (
      <span className="text-label font-bold uppercase text-soft">{label}</span>
    )}
    <p
      className={cn(
        "whitespace-nowrap font-dm font-black leading-none tabular-nums text-ink",
        headlineSize(children),
      )}
    >
      {children}
    </p>
    <p className="text-soft">{caption}</p>
  </div>
)

const Range = ({ card }: { card: CardOf<"statRange"> }) => {
  const span = card.max - card.min
  // The contract does not keep the average between the two, so content that
  // slips through still keeps the marker on the track.
  const position =
    span > 0
      ? Math.min(100, Math.max(0, ((card.average - card.min) / span) * 100))
      : 50

  return (
    <>
      <Headline label={homepageCopy.stats.average} caption={card.caption}>
        {formatStatValue(card.average, card.unit)}
      </Headline>
      <div className="flex flex-col gap-2">
        <div aria-hidden className="relative mt-2 h-2 rounded-full bg-bg">
          <div
            data-testid="range-marker"
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-malha"
            style={{ left: `${position}%` }}
          />
        </div>
        <div className="flex justify-between text-support tabular-nums">
          <RangeEnd
            label={homepageCopy.stats.min}
            value={formatStatValue(card.min, card.unit)}
          />
          <RangeEnd
            label={homepageCopy.stats.max}
            value={formatStatValue(card.max, card.unit)}
            end
          />
        </div>
      </div>
    </>
  )
}

const RangeEnd = ({
  label,
  value,
  end,
}: {
  label: string
  value: string
  end?: boolean
}) => (
  <span className={cn("flex flex-col", end ? "items-end" : "items-start")}>
    <span className="text-soft">{label}</span>
    <span className="font-bold">{value}</span>
  </span>
)

// The change leads; two bars show both periods to scale, the earlier one in
// the quiet line colour. A bar cannot show a negative value honestly, so then
// only the numbers remain.
const Comparison = ({ card }: { card: CardOf<"statComparison"> }) => {
  const change = formatStatChange(card.before, card.after, card.unit)
  const largest = Math.max(card.before, card.after) || 1
  const showBars = card.before >= 0 && card.after >= 0

  return (
    <>
      <Headline caption={card.caption}>
        {change ?? formatStatValue(card.after, card.unit)}
      </Headline>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-support">
        <PeriodBar
          label={card.beforeLabel}
          value={formatStatValue(card.before, card.unit)}
          share={showBars ? card.before / largest : null}
        />
        <PeriodBar
          label={card.afterLabel}
          value={formatStatValue(card.after, card.unit)}
          share={showBars ? card.after / largest : null}
          current
        />
      </div>
    </>
  )
}

const PeriodBar = ({
  label,
  value,
  share,
  current,
}: {
  label: string
  value: string
  share: number | null
  current?: boolean
}) => (
  <>
    <span className="text-soft">{label}</span>
    <div aria-hidden className="h-6">
      {share !== null && (
        // A zero still gets a sliver, so its row reads as a bar, not a gap.
        <div
          data-testid={current ? "period-bar-current" : "period-bar"}
          className={cn("h-full rounded-box", current ? "bg-ink" : "bg-line")}
          style={{ width: `${Math.max(share * 100, 2)}%` }}
        />
      )}
    </div>
    <span
      className={cn(
        "whitespace-nowrap text-right font-bold tabular-nums",
        current ? "text-ink" : "text-soft",
      )}
    >
      {value}
    </span>
  </>
)
