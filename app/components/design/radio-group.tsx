import * as RadioGroupPrimitive from "@radix-ui/react-radio-group"
import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"
import {
  describedControlProps,
  fieldLabelClassName,
  toggleRowClassName,
  toggleStateClassName,
  useFieldIds,
  type FieldProps,
} from "./field"
import { FieldError, FieldHint } from "./field-shell"

export type RadioOption = { value: string; label: string; disabled?: boolean }

type RadioGroupProps = FieldProps &
  Omit<ComponentProps<typeof RadioGroupPrimitive.Root>, "children"> & {
    options: RadioOption[]
  }

/** One choice among a few, all in view. Arrow keys move it, Tab leaves. */
export function RadioGroup({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  options,
  className,
  ...props
}: RadioGroupProps) {
  const ids = useFieldIds(id)
  return (
    <div className="flex flex-col gap-2">
      <span id={ids.labelId} className={fieldLabelClassName}>
        {label}
      </span>
      {hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>}
      <RadioGroupPrimitive.Root
        id={ids.controlId}
        aria-labelledby={ids.labelId}
        className={cn("flex flex-col", className)}
        {...props}
        {...describedControlProps(ids, { hint, error, describedBy })}
      >
        {options.map((option, index) => {
          const optionId = `${ids.controlId}-${index}`
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={toggleRowClassName}
            >
              <RadioGroupPrimitive.Item
                id={optionId}
                value={option.value}
                disabled={option.disabled}
                className={cn(
                  "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-bg",
                  toggleStateClassName,
                  "in-aria-invalid:border-danger",
                )}
              >
                <RadioGroupPrimitive.Indicator className="size-2.5 rounded-full bg-bg motion-safe:animate-in motion-safe:zoom-in-50" />
              </RadioGroupPrimitive.Item>
              {option.label}
            </label>
          )
        })}
      </RadioGroupPrimitive.Root>
      {error && <FieldError id={ids.errorId}>{error}</FieldError>}
    </div>
  )
}
