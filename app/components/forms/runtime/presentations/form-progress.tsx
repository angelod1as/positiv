import { formRuntimeCopy } from "~/copy/forms"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"

type FormProgressProps = {
  index: number
  total: number
}

/**
 * The bar carries the position for whoever sees it, the live region for whoever
 * does not: each screen moves focus to its control, so a screen reader would
 * never reach the bar. `aria-valuetext` spells the fraction out, because "3/14"
 * read aloud is a slash, and the label names what is advancing — a value with no
 * name is announced as "progress bar, etapa 3 de 14".
 */
export function FormProgress({ index, total }: FormProgressProps) {
  const newDesign = useNewDesignContext()

  // Under the new design the bar fills with a piece of the texture on a quiet
  // track, the way the step number does.
  if (newDesign) {
    return (
      <div className="flex flex-col gap-2">
        <div
          role="progressbar"
          aria-label={formRuntimeCopy.progressLabel}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index}
          aria-valuetext={`Etapa ${index} de ${total}`}
          className="h-2 w-full overflow-hidden rounded-full bg-card"
        >
          <div
            className="h-full rounded-full bg-malha brightness-104 saturate-130 motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>

        <p aria-live="polite" className="text-support font-bold text-soft">
          {formRuntimeCopy.progressOf(index, total)}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label={formRuntimeCopy.progressLabel}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={`Etapa ${index} de ${total}`}
        className="bg-muted h-1 w-full overflow-hidden rounded-full"
      >
        <div
          className="bg-primary h-full transition-all"
          style={{ width: `${(index / total) * 100}%` }}
        />
      </div>

      <p aria-live="polite" className="text-muted-foreground text-sm">
        {formRuntimeCopy.progressOf(index, total)}
      </p>
    </div>
  )
}
