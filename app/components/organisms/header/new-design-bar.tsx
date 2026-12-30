import { MenuIcon, XIcon } from "lucide-react"
import { type FC, type ReactNode, useEffect, useId, useRef, useState } from "react"
import { Form, useLocation } from "react-router"
import PositivLogo from "~/assets/brand/positiv-logo-colors.png"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import type { SiteLink } from "~/business/cms/site-settings.schema"
import { clearLikertDrafts } from "~/components/forms/custom/likert/likert-order"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import { Link } from "~/components/atoms/link/link"
import { ThemeChoice } from "~/components/atoms/theme-choice/theme-choice"
import { headerCopy } from "~/copy/layout"
import { useAnalytics } from "~/lib/hooks/use-analytics"
import type { Theme } from "~/lib/helpers/theme"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"
import type { ProfileWithRoles } from "~types/database/entities.types"
import { NewsDialog } from "../news-dialog/news-dialog"
import { DEFAULT_NEWS_ITEMS, hasVisibleNews } from "../news-dialog/news-utils"

const {
  root: { HOME },
  auth: { LOGIN },
  dash: {
    DASHBOARD,
    account: { ACCOUNT },
  },
  admin: { ADMIN_DASHBOARD },
} = paths

type NewDesignBarProps = {
  profile: ProfileWithRoles | null
  userEmail?: string | null
  isThereAnyNews: boolean
  mainNavigation: SiteLink[]
  navigation: SiteLink[]
  theme: Theme | null
}

const buttonBase =
  "inline-flex min-h-11 items-center gap-2 rounded-field border-2 px-5 font-extrabold transition-colors hover:border-acc hover:bg-acc hover:text-on-acc focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-acc"
const filledButton = cn(buttonBase, "border-ink bg-ink text-bg")
const outlinedButton = cn(buttonBase, "border-ink text-ink")
const menuItem =
  "flex min-h-11 w-full items-center gap-2 rounded-field px-3 text-left font-bold text-ink no-underline hover:bg-card hover:text-acc focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-acc"
const sectionLabel = "px-3 pb-1 text-label font-bold uppercase text-soft"

// The new design's bar (WEB-175): the main links always in sight; a visitor
// gets Entrar and a menu, someone signed in gets one menu, Minha área.
export const NewDesignBar: FC<NewDesignBarProps> = ({
  profile,
  userEmail,
  isThereAnyNews,
  mainNavigation: mainLinks,
  navigation,
  theme,
}) => {
  // The Studio allows four; a document edited around it still fits the bar.
  const mainNavigation = mainLinks.slice(0, 4)
  const { pathname } = useLocation()
  const { track } = useAnalytics()
  const [isOpen, setIsOpen] = useState(false)
  // The menu unmounts when closed; the choice made in it outlives it here.
  // When the loader reads a different cookie (set in another tab, say), that
  // one wins.
  const [chosenTheme, setChosenTheme] = useState(theme)
  const [loadedTheme, setLoadedTheme] = useState(theme)
  if (theme !== loadedTheme) {
    setLoadedTheme(theme)
    setChosenTheme(theme)
  }
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  const signedIn = Boolean(profile || userEmail)
  const displayName = profile
    ? profile.social_name || profile.full_name || profile.email
    : userEmail || undefined
  const canEnterAdminPanel = can(profile, PERMISSIONS.ADMIN_PANEL)
  const hasNews =
    isThereAnyNews && hasVisibleNews(canEnterAdminPanel, DEFAULT_NEWS_ITEMS)

  const close = () => setIsOpen(false)

  // Leaving the page closes the menu, reset while rendering rather than in an
  // effect, so the new page never paints with the menu still open.
  const [shownPath, setShownPath] = useState(pathname)
  if (pathname !== shownPath) {
    setShownPath(pathname)
    setIsOpen(false)
  }

  useEffect(() => {
    if (!isOpen) return
    // The news opens in a dialog over the menu; while it is up, the menu
    // stays, so closing it never pulls the dialog out from under the person.
    const dialogIsOpen = () =>
      Boolean(document.querySelector('[role="alertdialog"]'))
    const onPointerDown = (event: PointerEvent) => {
      if (dialogIsOpen()) return
      if (rootRef.current?.contains(event.target as Node)) return
      close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || dialogIsOpen())
        return
      close()
      buttonRef.current?.focus()
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    // On a phone the menu takes the screen, so the page behind holds still.
    document.body.classList.add("max-sm:overflow-hidden")
    return () => {
      document.body.classList.remove("max-sm:overflow-hidden")
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [isOpen])

  // tailwind-merge reads text-card-title as a color and drops it beside
  // text-ink, so a type size rides on a span of its own.
  const navLink = (link: SiteLink, className: string, labelClassName?: string) => (
    <ContentLink
      href={link.href}
      className={className}
      aria-current={link.href === pathname ? "page" : undefined}
      onClick={() => {
        track("nav_link_clicked", {
          area: "header",
          label: link.label,
          href: link.href,
        })
        close()
      }}
    >
      {labelClassName ? (
        <span className={labelClassName}>{link.label}</span>
      ) : (
        link.label
      )}
    </ContentLink>
  )

  const linkList = (
    links: SiteLink[],
    className: string,
    labelClassName?: string,
  ) => (
    <ul className="flex flex-col">
      {links.map((link) => (
        <li key={link._key}>{navLink(link, className, labelClassName)}</li>
      ))}
    </ul>
  )

  const section = (children: ReactNode, className?: string) => (
    <div className={cn("border-b border-line py-2 last:border-b-0", className)}>
      {children}
    </div>
  )

  const theMainLinksOnSmallScreens =
    mainNavigation.length > 0 &&
    section(
      linkList(
        mainNavigation,
        "flex min-h-11 items-center px-3 text-ink no-underline hover:text-acc aria-[current=page]:underline",
        "font-dm text-card-title font-black",
      ),
      "lg:hidden",
    )

  return (
    <div
      ref={rootRef}
      className="relative border-b border-line bg-bg"
      // Tabbing past the menu closes it, so focus never lands on the page
      // hidden behind it on a phone. Focus moving into the news dialog, or
      // to nowhere (a click on the panel itself), keeps it open.
      onBlur={(event) => {
        const next = event.relatedTarget
        if (!(next instanceof Element)) return
        if (event.currentTarget.contains(next)) return
        if (next.closest('[role="alertdialog"]')) return
        close()
      }}
    >
      <header className="flex items-center gap-6 px-4 py-3 sm:px-7">
        <Link variant="unstyled" to={HOME} className="shrink-0">
          <img
            alt={headerCopy.logoAlt}
            src={PositivLogo}
            className="max-h-8 w-auto object-contain"
          />
        </Link>

        {mainNavigation.length > 0 && (
          <nav
            aria-label={headerCopy.navigationLabel}
            className="hidden min-w-0 lg:block"
          >
            <ul className="flex items-center gap-6">
              {mainNavigation.map((link) => (
                <li key={link._key}>
                  {navLink(
                    link,
                    "inline-flex min-h-11 items-center border-b-3 border-transparent font-bold whitespace-nowrap text-ink no-underline hover:text-acc aria-[current=page]:border-ink",
                  )}
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {signedIn ? (
            <button
              ref={buttonRef}
              type="button"
              className={filledButton}
              aria-expanded={isOpen}
              aria-controls={panelId}
              aria-label={hasNews ? headerCopy.myAreaWithNews : headerCopy.myArea}
              onClick={() => setIsOpen((open) => !open)}
            >
              {headerCopy.myArea}
              {hasNews && (
                <span aria-hidden className="size-2.5 rounded-full bg-acc" />
              )}
            </button>
          ) : (
            <>
              {pathname !== LOGIN && (
                <Link
                  variant="unstyled"
                  to={LOGIN}
                  className={filledButton}
                  onClick={() =>
                    track("auth_link_clicked", {
                      action: "login",
                      area: "header",
                    })
                  }
                >
                  {headerCopy.login}
                </Link>
              )}
              <button
                ref={buttonRef}
                type="button"
                className={cn(outlinedButton, "w-11 justify-center px-0")}
                aria-expanded={isOpen}
                aria-controls={panelId}
                aria-label={isOpen ? headerCopy.closeMenu : headerCopy.openMenu}
                onClick={() => setIsOpen((open) => !open)}
              >
                {isOpen ? <XIcon aria-hidden /> : <MenuIcon aria-hidden />}
              </button>
            </>
          )}
        </div>
      </header>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-label={headerCopy.menuTitle}
          className={cn(
            "fixed inset-x-0 top-[var(--site-header-height,4rem)] bottom-0 overflow-y-auto overscroll-contain bg-bg px-4 py-4",
            "sm:absolute sm:inset-x-auto sm:right-7 sm:top-full sm:bottom-auto sm:mt-2 sm:max-h-[calc(100dvh-var(--site-header-height,4rem)-1rem)] sm:w-80 sm:rounded-card sm:border-2 sm:border-ink sm:px-2 sm:py-2",
          )}
        >
          {theMainLinksOnSmallScreens}

          {signedIn &&
            section(
              <>
                <p
                  className="px-3 pt-1 pb-2 font-dm text-card-title font-black wrap-anywhere text-ink"
                  data-umami-block
                >
                  {headerCopy.greeting(displayName ?? "")}
                </p>
                <ul className="flex flex-col">
                  <li>
                    <Link variant="unstyled" to={DASHBOARD} className={menuItem}>
                      {headerCopy.myEvents}
                    </Link>
                  </li>
                  <li>
                    <Link variant="unstyled" to={ACCOUNT} className={menuItem}>
                      {headerCopy.myAccount}
                    </Link>
                  </li>
                  {hasNews && (
                    <li className="[&_button]:min-h-11 [&_button]:w-full [&_button]:px-3 [&_button]:font-bold">
                      <NewsDialog
                        isThereAnyNews={isThereAnyNews}
                        isHeader
                        currentProfile={profile}
                        label={headerCopy.news}
                      />
                    </li>
                  )}
                  {canEnterAdminPanel && (
                    <li>
                      <Link
                        variant="unstyled"
                        to={ADMIN_DASHBOARD}
                        className={menuItem}
                      >
                        {headerCopy.adminTitle}
                      </Link>
                    </li>
                  )}
                </ul>
              </>,
            )}

          {navigation.length > 0 &&
            section(
              <>
                {signedIn && <p className={sectionLabel}>{headerCopy.moreLinks}</p>}
                {linkList(navigation, menuItem)}
              </>,
            )}

          {section(
            <div className="px-3 py-1">
              <ThemeChoice theme={chosenTheme} onChoose={setChosenTheme} />
            </div>,
          )}

          {signedIn &&
            section(
              <Form
                method="post"
                action={ACCOUNT}
                onSubmit={clearLikertDrafts}
              >
                <button type="submit" className={menuItem}>
                  {headerCopy.logout}
                </button>
              </Form>,
            )}
        </div>
      )}
    </div>
  )
}
