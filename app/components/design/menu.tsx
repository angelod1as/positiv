import * as MenuPrimitive from "@radix-ui/react-dropdown-menu"
import type { ComponentProps, ReactElement, ReactNode } from "react"
import { cn } from "~/lib/utils"

type MenuProps = {
  /** The button that opens the menu; it receives the trigger's behavior. */
  trigger: ReactElement
  children: ReactNode
  align?: "start" | "center" | "end"
  /** Renders the list somewhere other than the body. */
  container?: HTMLElement | null
}

/**
 * A list of actions behind a button, outlined in ink, under it. The arrows
 * move, Enter or Space acts, Escape closes with the focus back on the button.
 * The site's own menu in the bar is NewDesignBar (WEB-175), not this one.
 */
export function Menu({ trigger, children, align = "start", container }: MenuProps) {
  return (
    <MenuPrimitive.Root>
      <MenuPrimitive.Trigger asChild>{trigger}</MenuPrimitive.Trigger>
      <MenuPrimitive.Portal container={container}>
        <MenuPrimitive.Content
          align={align}
          sideOffset={6}
          collisionPadding={16}
          // Not through cn: tailwind-merge reads text-body as a color and
          // would drop it next to text-ink.
          className={[
            "z-50 min-w-56 max-w-(--radix-dropdown-menu-content-available-width) overflow-y-auto p-1",
            "max-h-(--radix-dropdown-menu-content-available-height)",
            "rounded-field border-2 border-ink bg-bg text-body text-ink",
            "motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0",
          ].join(" ")}
        >
          {children}
        </MenuPrimitive.Content>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  )
}

/** One action. The highlighted one fills with `acc`, like the select's. */
export function MenuItem({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Item>) {
  return (
    <MenuPrimitive.Item
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2 rounded-box px-3 font-bold outline-none select-none [&_svg]:size-5 [&_svg]:shrink-0",
        "data-highlighted:bg-acc data-highlighted:text-on-acc",
        "data-disabled:cursor-not-allowed data-disabled:font-normal data-disabled:text-soft",
        className,
      )}
      {...props}
    />
  )
}

/** A small title over a group of items. */
export function MenuLabel({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Label>) {
  return (
    <MenuPrimitive.Label
      // text-label stays outside cn, which would drop it next to text-soft.
      className={`text-label ${cn("px-3 pt-2 pb-1 font-bold uppercase text-soft", className)}`}
      {...props}
    />
  )
}

/** A line between groups. */
export function MenuSeparator({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Separator>) {
  return (
    <MenuPrimitive.Separator
      className={cn("mx-1 my-1 h-0.5 bg-ink", className)}
      {...props}
    />
  )
}
