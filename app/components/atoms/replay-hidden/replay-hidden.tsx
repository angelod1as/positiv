import type { ReactNode } from "react"
import { cn } from "~/lib/utils"

type ReplayHiddenProps = {
  children: ReactNode
  className?: string
  as?: "div" | "p"
}

/**
 * What a person answered or wrote about themselves, kept out of Umami's
 * replays. The recorder leaves out everything inside and draws a box of the
 * same size, painted by the `replay-hidden` rule in app.css, so whoever watches
 * the replay still sees where the person clicked.
 */
export function ReplayHidden({
  children,
  className,
  as: Tag = "div",
}: ReplayHiddenProps) {
  return (
    <Tag data-umami-block="" className={cn("replay-hidden", className)}>
      {children}
    </Tag>
  )
}
