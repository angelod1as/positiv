import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"

const cardStyles = cva("rounded-card p-6 text-ink", {
  variants: {
    variant: {
      filled: "bg-card",
      outlined: "border-2 border-ink bg-bg",
    },
  },
  defaultVariants: { variant: "filled" },
})

type CardProps = ComponentProps<"div"> &
  VariantProps<typeof cardStyles> & {
    /** Hands the look to the only child, such as an article or a link. */
    asChild?: boolean
  }

/**
 * A block that holds one thing: `filled` (default) on the card color, for
 * steps and quiet groups; `outlined` in ink, for events and calls to action
 * (docs/design-system.md, Card). No shadow, no thin grey border.
 */
export function Card({ variant, asChild = false, className, ...props }: CardProps) {
  const Component = asChild ? Slot : "div"
  return <Component className={cn(cardStyles({ variant }), className)} {...props} />
}
