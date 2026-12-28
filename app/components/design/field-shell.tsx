import type { ReactNode } from "react"
import { fieldLabelClassName, type FieldIds, type FieldProps } from "./field"

function FieldLabel({
  htmlFor,
  id,
  children,
}: {
  htmlFor?: string
  id?: string
  children: ReactNode
}) {
  return (
    <label htmlFor={htmlFor} id={id} className={fieldLabelClassName}>
      {children}
    </label>
  )
}

export function FieldHint({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  return (
    <p id={id} className="text-support text-soft">
      {children}
    </p>
  )
}

export function FieldError({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  return (
    <p id={id} className="text-support font-bold text-danger">
      {children}
    </p>
  )
}

/** The label above, the hint under it, the control, the error below. */
export function FieldShell({
  ids,
  label,
  hint,
  error,
  children,
}: FieldProps & { ids: FieldIds; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor={ids.controlId} id={ids.labelId}>
        {label}
      </FieldLabel>
      {hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>}
      {children}
      {error && <FieldError id={ids.errorId}>{error}</FieldError>}
    </div>
  )
}
