import { type FC, useId } from "react"
import PositivLogo from "~/assets/brand/positiv-logo-colors.png"
import Instagram from "~/assets/social/instagram.svg"
import type { SiteSettings } from "~/business/cms/site-settings.schema"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import { Copy } from "~/components/atoms/copy/copy"
import { Link } from "~/components/atoms/link/link"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { footerCopy, headerCopy } from "~/copy/layout"
import { useAnalytics } from "~/lib/hooks/use-analytics"
import paths from "~/lib/paths"
import type { ProfileWithRoles } from "~types/database/entities.types"
import { NewsDialog } from "../news-dialog/news-dialog"

const {
  root: { HOME },
} = paths

type NewDesignFooterProps = {
  isThereAnyNews: boolean
  currentProfile?: ProfileWithRoles | null
  siteSettings?: SiteSettings | null
  instagramFallbackUrl: string
  repositoryUrl: string
}

const linkClassName =
  "inline-flex min-h-11 items-center font-bold text-ink no-underline hover:text-acc hover:underline"

// The new design's footer (WEB-142): one card, a texture strip on top, the
// logo and the text, then each link group as a row (never four columns),
// then the news, Instagram and Open Source.
export const NewDesignFooter: FC<NewDesignFooterProps> = ({
  isThereAnyNews,
  currentProfile,
  siteSettings,
  instagramFallbackUrl,
  repositoryUrl,
}) => {
  const { track } = useAnalytics()
  // Unique per footer: /dev/design shows two next to the page's own.
  const idPrefix = useId()
  const footer = siteSettings?.footer
  const columns = footer?.columns ?? []
  const socialLinks = footer
    ? footer.social
    : [{ _key: "instagram", url: instagramFallbackUrl }]

  return (
    <footer className="w-full px-4 pt-section pb-4">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-card bg-card text-ink @container">
        <div aria-hidden className="h-3 bg-malha" />
        <div className="flex flex-col gap-8 p-6 @3xl:p-10">
          <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-12">
            <Link variant="unstyled" to={HOME} className="shrink-0 self-start">
              <img
                alt={headerCopy.logoAlt}
                src={PositivLogo}
                className="max-h-10 w-auto object-contain"
              />
            </Link>
            <div className="max-w-md text-support text-soft">
              {footer ? (
                <RichText value={footer.text} />
              ) : (
                <Copy>{footerCopy.copyright}</Copy>
              )}
            </div>
          </div>

          {columns.length > 0 && (
            <div className="flex flex-col gap-4">
              {columns.map((column) => (
                <div
                  key={column._key}
                  className="flex flex-col gap-1 @xl:flex-row @xl:items-center @xl:gap-6"
                >
                  <p
                    id={`${idPrefix}-column-${column._key}`}
                    className="text-label font-bold uppercase text-soft @xl:w-40 @xl:shrink-0"
                  >
                    {column.title}
                  </p>
                  <ul
                    aria-labelledby={`${idPrefix}-column-${column._key}`}
                    className="flex flex-wrap gap-x-6"
                  >
                    {column.links.map((link) => (
                      <li key={link._key}>
                        <ContentLink
                          variant="unstyled"
                          href={link.href}
                          className={linkClassName}
                          onClick={() =>
                            track("nav_link_clicked", {
                              area: "footer",
                              label: link.label,
                              href: link.href,
                            })
                          }
                        >
                          {link.label}
                        </ContentLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 border-t-2 border-ink pt-6 text-support @3xl:flex-row @3xl:flex-wrap @3xl:items-center @3xl:justify-between">
            {/* The news trigger is today's small link; it reads as the rest here. */}
            <div className="flex flex-wrap items-center gap-x-6 [&_button]:min-h-11 [&_button]:px-0 [&_button]:text-support [&_button]:font-bold [&_button]:text-ink">
              {socialLinks.map((social) => (
                <Link
                  key={social._key}
                  variant="unstyled"
                  target="_blank"
                  rel="noopener noreferrer"
                  to={social.url}
                  className={`${linkClassName} gap-2`}
                  onClick={() =>
                    track("outbound_link_clicked", {
                      destination: "instagram",
                      area: "footer",
                    })
                  }
                >
                  {/* A mask, so the icon takes the text color in both themes. */}
                  <span
                    aria-hidden
                    className="size-5 shrink-0 bg-current"
                    style={{
                      mask: `url("${Instagram}") center / contain no-repeat`,
                    }}
                  />
                  {footerCopy.instagram}
                </Link>
              ))}
              <NewsDialog
                isThereAnyNews={isThereAnyNews}
                currentProfile={currentProfile}
              />
            </div>
            <div className="text-soft [&_a]:font-bold [&_a]:text-ink">
              <Copy>{footerCopy.openSource(repositoryUrl)}</Copy>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
