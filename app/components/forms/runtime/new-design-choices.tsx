import { CheckIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { toggleRowClassName } from "~/components/design/field"
import { cn } from "~/lib/utils"

/**
 * The radio and the box are the page's own inputs, drawn like the design's
 * (docs/design-system.md, Checkbox and RadioGroup): ink outline, filled with
 * ink when on, the accent on hover, danger when the group is wrong. Native,
 * so the arrows, Space and the screens that focus "the first input" behave
 * as they always did.
 */
const toggleInputClassName = cn(
  "size-6 shrink-0 cursor-pointer appearance-none border-2 border-ink bg-bg",
  "motion-safe:transition-colors motion-safe:duration-150",
  "group-hover:not-disabled:border-acc",
  "in-aria-invalid:border-danger",
  "disabled:cursor-not-allowed disabled:border-line",
)

// An alternative can run to several lines: the control sits by the first
// one, and the rows keep apart so two long alternatives read as two.
const choiceRowClassName = cn(toggleRowClassName, "items-start py-2.5")

// The ink disc with the page's color in the middle, as the design's radio.
const radioInputClassName = cn(
  toggleInputClassName,
  "rounded-full checked:bg-[radial-gradient(circle,var(--bg)_0_4px,var(--ink)_5px)]",
  "group-hover:not-disabled:checked:bg-[radial-gradient(circle,var(--bg)_0_4px,var(--acc)_5px)]",
)

const boxInputClassName = cn(
  toggleInputClassName,
  "peer rounded-box checked:bg-ink group-hover:not-disabled:checked:bg-acc",
)

export function Radio({
  label,
  ...props
}: { label: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={choiceRowClassName}>
      <input type="radio" className={radioInputClassName} {...props} />
      <span>{label}</span>
    </label>
  )
}

export function Box({
  label,
  ...props
}: { label: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={choiceRowClassName}>
      <span className="relative grid shrink-0 place-items-center">
        <input type="checkbox" className={boxInputClassName} {...props} />
        <CheckIcon
          aria-hidden
          strokeWidth={3.5}
          className="pointer-events-none invisible absolute size-4 text-bg peer-checked:visible"
        />
      </span>
      <span>{label}</span>
    </label>
  )
}

/**
 * A horizontal scale of five points: the line runs between the first and the
 * last point behind them, each label under its point. Shared by the Likert and
 * the rating.
 */
export function Scale({
  name,
  labelledBy,
  describedBy,
  error,
  points,
}: {
  name: string
  labelledBy?: string
  describedBy?: string
  error?: string
  points: {
    value: string
    checked: boolean
    onChange: () => void
    label: ReactNode
    shortcut?: string
  }[]
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      className="relative grid grid-cols-5"
    >
      <div
        aria-hidden="true"
        className="absolute top-[1.375rem] right-[10%] left-[10%] h-0.5 bg-line"
      />
      {points.map((point) => (
        <label
          key={point.value}
          className="group relative flex min-h-11 cursor-pointer flex-col items-center gap-2 px-0.5 pt-2.5 text-center text-[0.8125rem] leading-tight wrap-normal text-ink sm:text-support"
        >
          <input
            type="radio"
            name={name}
            value={point.value}
            checked={point.checked}
            aria-keyshortcuts={point.shortcut}
            onChange={point.onChange}
            className={radioInputClassName}
          />
          {point.label}
          {/* The key that picks it, for whoever has a keyboard; the radio
              announces it through aria-keyshortcuts. */}
          {point.shortcut ? (
            <kbd
              aria-hidden="true"
              className="hidden min-w-6 rounded-box border-2 border-line px-1 font-mono text-xs text-soft pointer-fine:inline-block"
            >
              {point.shortcut}
            </kbd>
          ) : null}
        </label>
      ))}
    </div>
  )
}
