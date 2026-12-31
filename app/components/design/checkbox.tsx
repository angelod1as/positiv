import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { CheckIcon } from "lucide-react"
import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"
import {
  describedControlProps,
  toggleRowClassName,
  toggleStateClassName,
  useFieldIds,
  type FieldProps,
} from "./field"
import { FieldError, FieldHint } from "./field-shell"

type CheckboxProps = FieldProps &
  Omit<ComponentProps<typeof CheckboxPrimitive.Root>, "children">

/** A box with its label beside it; the whole row is the touch target. */
export function Checkbox({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  className,
  ...props
}: CheckboxProps) {
  const ids = useFieldIds(id)
  return (
    <div>
      <label htmlFor={ids.controlId} className={toggleRowClassName}>
        <CheckboxPrimitive.Root
          id={ids.controlId}
          className={cn(
            "mt-0.5 grid size-6 shrink-0 place-items-center rounded-box border-2 border-ink bg-bg text-bg",
            toggleStateClassName,
            className,
          )}
          {...props}
          {...describedControlProps(ids, { hint, error, describedBy })}
        >
          <CheckboxPrimitive.Indicator className="motion-safe:animate-in motion-safe:zoom-in-50">
            <CheckIcon aria-hidden strokeWidth={3.5} className="size-4" />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        {label}
      </label>
      {hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>}
      {error && <FieldError id={ids.errorId}>{error}</FieldError>}
    </div>
  )
}
