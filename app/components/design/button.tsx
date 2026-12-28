import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"

const buttonStyles = cva(
  [
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-2 px-6",
    "text-body font-bold [&_svg]:size-5 [&_svg]:shrink-0",
    "motion-safe:transition-[background-color,border-color,color,scale] motion-safe:duration-150",
    "not-disabled:hover:border-acc not-disabled:hover:bg-acc not-disabled:hover:text-on-acc",
    "motion-safe:not-disabled:active:scale-[0.97]",
    "disabled:cursor-not-allowed",
  ],
  {
    variants: {
      variant: {
        filled:
          "border-ink bg-ink text-bg disabled:border-line disabled:bg-line disabled:text-bg",
        outlined:
          "border-ink bg-transparent text-ink disabled:border-line disabled:text-soft",
      },
    },
    defaultVariants: { variant: "filled" },
  },
)

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonStyles> & {
    /** Hands the look to the only child, such as a link. */
    asChild?: boolean
  }

/**
 * Filled for the block's one main action, outlined for the rest
 * (docs/design-system.md, Buttons).
 */
export function Button({
  variant,
  asChild = false,
  type,
  className,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot className={cn(buttonStyles({ variant }), className)} {...props} />
    )
  }
  return (
    <button
      type={type ?? "button"}
      className={cn(buttonStyles({ variant }), className)}
      {...props}
    />
  )
}
