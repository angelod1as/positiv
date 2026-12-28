import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"
import {
  describedControlProps,
  fieldBoxClassName,
  useFieldIds,
  type FieldProps,
} from "./field"
import { FieldShell } from "./field-shell"

type TextFieldProps = FieldProps & Omit<ComponentProps<"input">, "children">

export function TextField({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  type = "text",
  className,
  ...props
}: TextFieldProps) {
  const ids = useFieldIds(id)
  return (
    <FieldShell ids={ids} label={label} hint={hint} error={error}>
      <input
        id={ids.controlId}
        type={type}
        className={cn(fieldBoxClassName, className)}
        {...props}
        {...describedControlProps(ids, { hint, error, describedBy })}
      />
    </FieldShell>
  )
}
