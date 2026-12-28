import * as SelectPrimitive from "@radix-ui/react-select"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"
import {
  describedControlProps,
  fieldBoxClassName,
  useFieldIds,
  type FieldProps,
} from "./field"
import { FieldShell } from "./field-shell"

export type SelectOption = { value: string; label: string; disabled?: boolean }

type SelectFieldProps = FieldProps &
  Omit<ComponentProps<typeof SelectPrimitive.Root>, "children"> & {
    id?: string
    "aria-describedby"?: string
    options: SelectOption[]
    placeholder?: string
    /** Where the open list renders; by default, the end of the body. */
    container?: HTMLElement | null
  }

/** One choice from a list too long to show as radios. */
export function SelectField({
  label,
  hint,
  error,
  id,
  "aria-describedby": describedBy,
  options,
  placeholder,
  container,
  ...props
}: SelectFieldProps) {
  const ids = useFieldIds(id)
  return (
    <FieldShell ids={ids} label={label} hint={hint} error={error}>
      <SelectPrimitive.Root {...props}>
        <SelectPrimitive.Trigger
          id={ids.controlId}
          className={cn(
            fieldBoxClassName,
            "group flex cursor-pointer items-center justify-between gap-3 text-left data-placeholder:text-soft",
          )}
          {...describedControlProps(ids, { hint, error, describedBy })}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon asChild>
            <ChevronDownIcon
              aria-hidden
              className="size-5 shrink-0 motion-safe:transition-transform group-data-[state=open]:rotate-180"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal container={container}>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className={cn(
              "z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden",
              "rounded-field border-2 border-ink bg-bg text-body text-ink",
              "motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0",
            )}
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-box px-3 outline-none select-none",
                    "data-highlighted:bg-acc data-highlighted:text-on-acc",
                    "data-disabled:cursor-not-allowed data-disabled:text-soft",
                  )}
                >
                  <SelectPrimitive.ItemText>
                    {option.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <CheckIcon aria-hidden strokeWidth={3} className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </FieldShell>
  )
}
