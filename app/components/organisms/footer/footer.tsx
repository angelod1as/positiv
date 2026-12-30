import type { FC } from "react"
import Instagram from "~/assets/social/instagram.svg"
import type { SiteSettings } from "~/business/cms/site-settings.schema"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import { Copy } from "~/components/atoms/copy/copy"
import { Link } from "~/components/atoms/link/link"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { footerCopy } from "~/copy/layout"
import { useAnalytics } from "~/lib/hooks/use-analytics"
import type { ProfileWithRoles } from "~types/database/entities.types"
import { NewsDialog } from "../news-dialog/news-dialog"
import { NewDesignFooter } from "./new-design-footer"

const FALLBACK_INSTAGRAM_URL = "https://instagram.com/positivparty"
const REPOSITORY_URL = "https://github.com/angelod1as/positiv"

type FooterProps = {
  isThereAnyNews: boolean
  currentProfile?: ProfileWithRoles | null
  siteSettings?: SiteSettings | null
  /** The new design's footer (WEB-142), only with its key on. */
  newDesign?: boolean
}

const InstagramLink: FC<{ url: string }> = ({ url }) => {
  const { track } = useAnalytics()

  return (
    <Link
      target="_blank"
      to={url}
      className="flex gap-2 items-center"
      onClick={() =>
        track("outbound_link_clicked", {
          destination: "instagram",
          area: "footer",
        })
      }
    >
      <img src={Instagram} alt={footerCopy.instagramIconAlt} width={20} className="dark:invert" />{" "}
      {footerCopy.instagram}
    </Link>
  )
}

export const Footer: FC<FooterProps> = ({
  isThereAnyNews,
  currentProfile,
  siteSettings,
  newDesign = false,
}) => {
  const { track } = useAnalytics()
  if (newDesign) {
    return (
      <NewDesignFooter
        isThereAnyNews={isThereAnyNews}
        currentProfile={currentProfile}
        siteSettings={siteSettings}
        instagramFallbackUrl={FALLBACK_INSTAGRAM_URL}
        repositoryUrl={REPOSITORY_URL}
      />
    )
  }
  const footer = siteSettings?.footer
  const columns = footer?.columns ?? []
  const hasColumns = columns.length > 0
  const socialLinks = footer
    ? footer.social
    : [{ _key: "instagram", url: FALLBACK_INSTAGRAM_URL }]

  return (
    <footer className="text-xs w-full p-3 bg-gray-100 border dark:bg-card">
      <div className="px-4 md:px-6">
        <div
          data-testid="footer-grid"
          className="grid grid-cols-1 text-gray-600 dark:text-soft lg:grid-cols-2 gap-4 items-start text-center"
        >
          {hasColumns && (
            <div className="flex flex-wrap justify-center gap-8">
              {columns.map((column) => (
                <div key={column._key}>
                  <p id={`footer-column-${column._key}`} className="font-bold">
                    {column.title}
                  </p>
                  <ul
                    aria-labelledby={`footer-column-${column._key}`}
                    className="flex flex-col gap-1 pt-1"
                  >
                    {column.links.map((link) => (
                      <li key={link._key}>
                        <ContentLink
                          href={link.href}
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
          <div className={hasColumns ? undefined : "lg:col-span-2"}>
            <div className="text-gray-600 dark:text-soft">
              {footer ? (
                <RichText value={footer.text} />
              ) : (
                <Copy>{footerCopy.copyright}</Copy>
              )}
            </div>
            <NewsDialog
              isThereAnyNews={isThereAnyNews}
              currentProfile={currentProfile}
            />
            <Copy>{footerCopy.openSource(REPOSITORY_URL)}</Copy>
            <div className="flex justify-center items-center space-x-4">
              {socialLinks.map((social) => (
                <InstagramLink key={social._key} url={social.url} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
