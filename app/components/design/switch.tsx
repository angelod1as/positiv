import * as SwitchPrimitive from "@radix-ui/react-switch"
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

type SwitchProps = FieldProps &
  Omit<ComponentProps<typeof SwitchPrimitive.Root>, "children">

/** On or off, applied at once. For a choice sent with a form, use Checkbox. */
export function Switch({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  className,
  ...props
}: SwitchProps) {
  const ids = useFieldIds(id)
  return (
    <div>
      <label htmlFor={ids.controlId} className={toggleRowClassName}>
        <SwitchPrimitive.Root
          id={ids.controlId}
          className={cn(
            "-mt-0.5 inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-ink bg-bg px-1",
            toggleStateClassName,
            className,
          )}
          {...props}
          {...describedControlProps(ids, { hint, error, describedBy })}
        >
          <SwitchPrimitive.Thumb
            className={cn(
              "block size-5 rounded-full bg-ink",
              "motion-safe:transition-[translate,background-color] motion-safe:duration-150",
              "data-[state=checked]:translate-x-6 data-[state=checked]:bg-bg",
              "data-disabled:bg-line data-disabled:data-[state=checked]:bg-bg",
            )}
          />
        </SwitchPrimitive.Root>
        {label}
      </label>
      {hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>}
      {error && <FieldError id={ids.errorId}>{error}</FieldError>}
    </div>
  )
}
