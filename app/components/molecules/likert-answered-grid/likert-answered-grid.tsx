import type { ComponentProps } from "react"
import { cn } from "~/lib/utils"

type LikertAnsweredGridProps = ComponentProps<"ol"> & {
  /** Lets the three columns of a wide screen grow past a narrow page column. */
  breakOut?: boolean
}

export function LikertAnsweredGrid({
  breakOut,
  className,
  ...props
}: LikertAnsweredGridProps) {
  return (
    <ol
      {...props}
      className={cn(
        "grid list-none grid-cols-1 gap-4 pl-0 sm:grid-cols-2 lg:grid-cols-3",
        breakOut && "lg:w-[min(64rem,calc(100vw-3rem))] lg:self-center",
        className,
      )}
    />
  )
}
