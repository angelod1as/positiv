import { CalendarIcon, MenuIcon, Table2Icon, UserIcon } from "lucide-react"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { type FC, useEffect, useRef, useState } from "react"
import { useLocation } from "react-router"
import { ReplayHidden } from "~/components/atoms/replay-hidden/replay-hidden"
import PositivLogo from "~/assets/brand/positiv-logo-colors.png"
import { Button } from "~/components/atoms/button/button"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import { Link } from "~/components/atoms/link/link"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet"
import { Separator } from "~/components/ui/separator"
import { headerCopy } from "~/copy/layout"
import { useAnalytics } from "~/lib/hooks/use-analytics"
import paths from "~/lib/paths"
import type { PortableText } from "~/business/cms/content.schema"
import type { SiteLink } from "~/business/cms/site-settings.schema"
import type { Theme } from "~/lib/helpers/theme"
import type { ProfileWithRoles } from "~types/database/entities.types"
import { NewsDialog } from "../news-dialog/news-dialog"
import { NewDesignBar } from "./new-design-bar"
import { Notice } from "../notice/notice"

const {
  root: { HOME },
  auth: { LOGIN },
  dash: {
    DASHBOARD,
    account: { ACCOUNT },
  },
  admin: { ADMIN_DASHBOARD },
} = paths

type HeaderProps = {
  profile: ProfileWithRoles | null
  userEmail?: string | null
  isProdInDev?: boolean
  isThereAnyNews: boolean
  navigation?: SiteLink[]
  mainNavigation?: SiteLink[]
  theme?: Theme | null
  notice?: PortableText | null
  editorialSystemUnavailable?: boolean
  newDesign?: boolean
}

export const Header: FC<HeaderProps> = ({
  profile,
  userEmail,
  isProdInDev,
  isThereAnyNews,
  navigation = [],
  mainNavigation = [],
  theme = null,
  notice = null,
  editorialSystemUnavailable = false,
  newDesign = false,
}) => {
  const { pathname } = useLocation()
  const { track } = useAnalytics()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const top = topRef.current
    if (!top || typeof ResizeObserver === "undefined") return

    const root = document.documentElement
    const observer = new ResizeObserver(([entry]) => {
      const height =
        entry.borderBoxSize?.[0]?.blockSize ??
        entry.target.getBoundingClientRect().height
      root.style.setProperty("--site-header-height", `${height}px`)
    })
    observer.observe(top)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--site-header-height")
    }
  }, [])

  const showButton = pathname !== "/entrar"
  const displayName = profile
    ? profile.social_name || profile.full_name || profile.email
    : userEmail || undefined
  const canEnterAdminPanel = can(profile, PERMISSIONS.ADMIN_PANEL)
  const showButtons = profile || userEmail
  const platformInMenu = showButton && !!showButtons
  const hasNavigation = navigation.length > 0
  const closeMenu = () => setIsMenuOpen(false)

  return (
    <>
      {isProdInDev && (
        <div className="bg-red-400 fixed top-0 left-0 z-50 w-full text-center font-bold">
          {headerCopy.prodInDevWarning}
        </div>
      )}
      <div ref={topRef} className="fixed top-0 left-0 z-30 w-full">
        <Notice
          notice={notice}
          editorialSystemUnavailable={editorialSystemUnavailable}
        />
        {newDesign ? (
          <NewDesignBar
            profile={profile}
            userEmail={userEmail}
            isThereAnyNews={isThereAnyNews}
            mainNavigation={mainNavigation}
            navigation={navigation}
            theme={theme}
          />
        ) : (
        <header className="flex items-center justify-between gap-2 p-4 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60 px-[1.75rem]">
          <div className="min-w-0 sm:shrink-0 text-xl font-bold">
            <Link variant="unstyled" to={HOME}>
              <img
                alt={headerCopy.logoAlt}
                src={PositivLogo}
                className="w-auto max-w-full object-contain px-2 py-1 rounded-lg max-h-8"
              />
            </Link>
          </div>
          <div className="flex min-w-0 shrink-0 sm:shrink items-center space-x-2">
            {showButton &&
              (showButtons ? (
                <div className="hidden sm:flex min-w-0 items-center space-x-2">
                  {!!displayName && (
                    <ReplayHidden as="p" className="hidden sm:block truncate">
                      {headerCopy.greeting(displayName)}
                    </ReplayHidden>
                  )}
                  <NewsDialog isThereAnyNews={isThereAnyNews} isHeader={true} currentProfile={profile} />
                  <Button
                    asChild
                    variant="outline"
                    title={headerCopy.dashboardTitle}
                    to={DASHBOARD}
                  >
                    <CalendarIcon />
                  </Button>
                  {canEnterAdminPanel && (
                    <Button
                      asChild
                      variant="outline"
                      title={headerCopy.adminTitle}
                      to={ADMIN_DASHBOARD}
                    >
                      <Table2Icon />
                    </Button>
                  )}
                  <Button asChild variant="outline" title={headerCopy.accountTitle} to={ACCOUNT}>
                    <UserIcon />
                  </Button>
                </div>
              ) : (
                <Button
                  to={LOGIN}
                  onClick={() =>
                    track("auth_link_clicked", { action: "login", area: "header" })
                  }
                >
                  {headerCopy.login}
                </Button>
              ))}
            {(hasNavigation || platformInMenu) && (
              <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    className={hasNavigation ? undefined : "sm:hidden"}
                    aria-label={headerCopy.openMenu}
                  >
                    <MenuIcon />
                  </Button>
                </SheetTrigger>
                <SheetContent aria-describedby={undefined}>
                  <SheetHeader>
                    <SheetTitle className="sr-only">{headerCopy.menuTitle}</SheetTitle>
                  </SheetHeader>
                  {platformInMenu && (
                    <div className="flex flex-col gap-2 px-1 sm:hidden">
                      {!!displayName && (
                        <ReplayHidden as="p" className="px-3 wrap-anywhere">
                          {headerCopy.greeting(displayName)}
                        </ReplayHidden>
                      )}
                      <NewsDialog
                        isThereAnyNews={isThereAnyNews}
                        isHeader={true}
                        currentProfile={profile}
                        label={headerCopy.news}
                      />
                      <Button
                        variant="ghost"
                        className="justify-start"
                        to={DASHBOARD}
                        linkProps={{ onClick: closeMenu }}
                      >
                        <CalendarIcon />
                        {headerCopy.dashboardTitle}
                      </Button>
                      {canEnterAdminPanel && (
                        <Button
                          variant="ghost"
                          className="justify-start"
                          to={ADMIN_DASHBOARD}
                          linkProps={{ onClick: closeMenu }}
                        >
                          <Table2Icon />
                          {headerCopy.adminTitle}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        className="justify-start"
                        to={ACCOUNT}
                        linkProps={{ onClick: closeMenu }}
                      >
                        <UserIcon />
                        {headerCopy.accountTitle}
                      </Button>
                    </div>
                  )}
                  {platformInMenu && hasNavigation && (
                    <Separator
                      decorative={false}
                      className="mx-4 data-[orientation=horizontal]:w-auto sm:hidden"
                    />
                  )}
                  {hasNavigation && (
                    <nav aria-label={headerCopy.navigationLabel}>
                      <ul className="flex flex-col gap-4 px-4">
                        {navigation.map((link) => (
                          <li key={link._key}>
                            <ContentLink
                              href={link.href}
                              className="no-underline hover:underline"
                              onClick={() => {
                                track("nav_link_clicked", {
                                  area: "header",
                                  label: link.label,
                                  href: link.href,
                                })
                                setIsMenuOpen(false)
                              }}
                              aria-current={
                                link.href === pathname ? "page" : undefined
                              }
                            >
                              {link.label}
                            </ContentLink>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  )}
                </SheetContent>
              </Sheet>
            )}
          </div>
        </header>
        )}
      </div>
    </>
  )
}
