import { Copy } from "~/components/atoms/copy/copy"
import { cn } from "~/lib/utils"
import type { FCC } from "~types/utils/utils.types"
import { useOverlay } from "../overlay/overlay-context"

type BlockProps = {
  title?: string | null
  subtitle?: string | null
  className?: string
}

// A Section of the page under the new design: the section space around it,
// the content on one column width, and the title, when there is one, aligned
// with the start of the content rather than centred.
export const Block: FCC<BlockProps> = ({
  title,
  subtitle,
  className,
  children,
}) => {
  const overlay = useOverlay()

  return (
    <section
      className={cn("bg-bg px-4 py-section md:px-6", className)}
      {...(overlay && { "data-sanity-edit-target": "" })}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        {title && (
          <header className="flex max-w-2xl flex-col gap-3">
            <h2>{title}</h2>
            {subtitle && (
              <p className="text-soft">
                <Copy inline>{subtitle}</Copy>
              </p>
            )}
          </header>
        )}
        {children}
      </div>
    </section>
  )
}
