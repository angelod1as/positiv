import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"
import {
  describedControlProps,
  fieldBoxClassName,
  useFieldIds,
  type FieldProps,
} from "./field"
import { FieldShell } from "./field-shell"

type TextareaFieldProps = FieldProps &
  Omit<ComponentProps<"textarea">, "children">

export function TextareaField({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  rows = 4,
  className,
  ...props
}: TextareaFieldProps) {
  const ids = useFieldIds(id)
  return (
    <FieldShell ids={ids} label={label} hint={hint} error={error}>
      <textarea
        id={ids.controlId}
        rows={rows}
        className={cn(fieldBoxClassName, "resize-y py-3", className)}
        {...props}
        {...describedControlProps(ids, { hint, error, describedBy })}
      />
    </FieldShell>
  )
}
