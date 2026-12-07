import { likertProgressCopy as copy } from "~/copy/admin"

type Respondents = { answered: number; total: number }

const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
})

function RespondentsRow({
  label,
  answered,
  total,
}: Respondents & { label: string }) {
  const share = total > 0 ? answered / total : 0

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="flex items-baseline gap-2">
        <span className="text-3xl font-bold leading-none tabular-nums">
          {answered.toLocaleString("pt-BR")}
        </span>
        <span className="tabular-nums">{copy.ofTotal(total)}</span>
      </p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
        aria-valuetext={copy.barText(answered, total)}
        className="bg-muted h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className="bg-primary h-full"
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        {copy.missing(total - answered, percent.format(share))}
      </p>
    </div>
  )
}

// Counts only: the answers themselves stay on each person's page.
export function LikertProgress({
  everyone,
  veterans,
}: {
  everyone: Respondents
  veterans: Respondents
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2>{copy.title}</h2>
      <p className="text-xs">{copy.rule}</p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <RespondentsRow label={copy.everyone} {...everyone} />
        <RespondentsRow label={copy.veterans} {...veterans} />
      </div>
    </section>
  )
}
