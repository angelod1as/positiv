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
      className="flex flex-col gap-4 rounded-xl border bg-card px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:gap-6 sm:px-8 sm:py-5"
    >
      <dl
        className={
          stats.length === 3
            ? "grid flex-1 grid-cols-[1fr_1.3fr_1fr]"
            : "grid flex-1 grid-cols-2"
        }
      >
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={
              index === 0
                ? "flex flex-col-reverse pr-2 sm:pr-6"
                : "flex flex-col-reverse border-l px-2 sm:px-6"
            }
          >
            <dt className="text-xs leading-tight text-muted-foreground sm:text-sm">
              {stat.label}
            </dt>
            <dd className="whitespace-nowrap font-dm text-base leading-tight font-semibold sm:text-3xl">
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
