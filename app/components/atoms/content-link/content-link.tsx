import type { ReactNode } from "react"
import { Link } from "~/components/atoms/link/link"

type ContentLinkProps = {
  href?: string
  children?: ReactNode
  className?: string
  variant?: "default" | "unstyled"
  onClick?: () => void
  "aria-current"?: "page"
}

export const ContentLink = ({
  href,
  children,
  className,
  variant,
  onClick,
  "aria-current": ariaCurrent,
}: ContentLinkProps): ReactNode =>
  // A page of the site, or an e-mail to write: neither opens a new tab.
  href?.startsWith("/") || href?.startsWith("mailto:") ? (
    <Link
      to={href}
      className={className}
      variant={variant}
      onClick={onClick}
      aria-current={ariaCurrent}
    >
      {children}
    </Link>
  ) : (
    <Link
      to={href ?? ""}
      target="_blank"
      rel="noreferrer"
      className={className}
      variant={variant}
      onClick={onClick}
    >
      {children}
    </Link>
  )
