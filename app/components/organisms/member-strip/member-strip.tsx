import { ArrowRight } from "lucide-react"
import { Button } from "~/components/atoms/button/button"
import type { AttendanceSummary } from "~/business/application/attended-events"
import { dashboardCopy } from "~/copy/dashboard"
import { formatMonthYear } from "~/lib/helpers/format-month-year"
import paths from "~/lib/paths"

const {
  dash: {
    participant: { MY_PARTIES },
  },
} = paths

const copy = dashboardCopy.you

type MemberStripProps = {
  summary: AttendanceSummary | null
}

/** The "Você" strip: the person's numbers at the top of the dashboard. */
export function MemberStrip({ summary }: MemberStripProps) {
  if (!summary) return null

  const stats = [
    { value: String(summary.attended), label: copy.attended },
    ...(summary.since
      ? [{ value: formatMonthYear(summary.since), label: copy.since }]
      : []),
    { value: String(summary.surveysAnswered), label: copy.surveysAnswered },
  ]

  return (
    <section
      aria-label={copy.label}
      className="flex flex-col gap-4 rounded-xl border bg-card px-5 py-4 shadow-sm lg:flex-row lg:items-center lg:gap-6 lg:px-8 lg:py-5"
    >
      <dl
        className={
          stats.length === 3
            ? "flex flex-1 flex-col divide-y lg:grid lg:grid-cols-[1fr_1.3fr_1fr] lg:divide-y-0"
            : "flex flex-1 flex-col divide-y lg:grid lg:grid-cols-2 lg:divide-y-0"
        }
      >
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={
              index === 0
                ? "flex flex-row-reverse items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0 lg:flex-col-reverse lg:justify-start lg:gap-0 lg:py-0 lg:pr-6"
                : "flex flex-row-reverse items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0 lg:flex-col-reverse lg:justify-start lg:gap-0 lg:border-l lg:px-6 lg:py-0"
            }
          >
            <dt className="text-sm leading-tight text-muted-foreground">
              {stat.label}
            </dt>
            <dd className="whitespace-nowrap font-dm text-xl leading-tight font-semibold lg:text-3xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
      <Button to={MY_PARTIES} variant="outline">
        {copy.more}
        <ArrowRight aria-hidden />
      </Button>
    </section>
  )
}
