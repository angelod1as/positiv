import { useId, type ReactNode } from "react"
import { cn } from "~/lib/utils"

/** What every form control of the new design takes besides its own props. */
export type FieldProps = {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
}

export type FieldIds = {
  controlId: string
  labelId: string
  hintId: string
  errorId: string
}

export function useFieldIds(id?: string): FieldIds {
  const generated = useId()
  const controlId = id ?? generated
  return {
    controlId,
    labelId: `${controlId}-label`,
    hintId: `${controlId}-hint`,
    errorId: `${controlId}-error`,
  }
}

/**
 * The ARIA a control needs to be read with its hint and error, after any
 * description the caller gave it.
 */
export function describedControlProps(
  ids: FieldIds,
  {
    hint,
    error,
    describedBy,
  }: Pick<FieldProps, "hint" | "error"> & { describedBy?: string },
) {
  const describedByIds = [describedBy, hint && ids.hintId, error && ids.errorId]
    .filter(Boolean)
    .join(" ")
  return {
    "aria-describedby": describedByIds || undefined,
    "aria-invalid": error ? true : undefined,
  }
}

/** A field's name, always visible above it. */
export const fieldLabelClassName = "text-body font-bold text-ink"

/** The box shared by the text field, the textarea and the select. */
export const fieldBoxClassName = cn(
  "w-full min-h-11 rounded-field border-2 border-ink bg-bg px-4 text-body text-ink",
  "placeholder:text-soft",
  "motion-safe:transition-colors motion-safe:duration-150",
  "not-disabled:not-aria-invalid:hover:border-acc",
  "aria-invalid:border-danger",
  "disabled:cursor-not-allowed disabled:border-line disabled:text-soft",
)

/**
 * The row of a checkbox, a switch or a radio option: 44px tall, all clickable.
 * The control sits by the label's first line, so a label that runs to several
 * lines flows down under itself, and two long options still read as two.
 */
export const toggleRowClassName =
  "group flex min-h-11 cursor-pointer items-start gap-3 py-2 text-body text-ink has-disabled:cursor-not-allowed has-disabled:text-soft"

/** Ink outline, filled when on; the accent on hover, danger when invalid. */
export const toggleStateClassName = cn(
  "motion-safe:transition-colors motion-safe:duration-150",
  "data-[state=checked]:bg-ink",
  "group-hover:not-disabled:not-aria-invalid:not-in-aria-invalid:border-acc group-hover:not-disabled:data-[state=checked]:bg-acc",
  "aria-invalid:border-danger",
  "disabled:border-line disabled:data-[state=checked]:bg-line",
)
