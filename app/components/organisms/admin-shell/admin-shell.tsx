import {
  ArrowLeftIcon,
  BarChart3Icon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  LayoutDashboardIcon,
  MenuIcon,
  MessageSquareIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import { useState, type ReactNode } from "react"
import { Link, NavLink } from "react-router"
import PositivLogo from "~/assets/brand/positiv-logo-colors.png"
import { Button } from "~/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet"
import { adminMenuCopy } from "~/copy/admin"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"
import type { AdminSection, Crumb } from "./admin-trail"

const {
  root: { HOME },
  admin: {
    ADMIN_DASHBOARD,
    ADMIN_PARTICIPANTS,
    ADMIN_FEEDBACKS,
    ADMIN_DATAVIZ,
    ADMIN_SETTINGS,
    events: { ADMIN_EVENTS },
  },
} = paths
const { sections, external } = adminMenuCopy

const SECTIONS: { section: AdminSection; to: string; icon: LucideIcon }[] = [
  { section: "dashboard", to: ADMIN_DASHBOARD, icon: LayoutDashboardIcon },
  // Until WEB-114 gives it a list, /admin/eventos redirects to the dashboard,
  // so a click here lights up Painel.
  { section: "events", to: ADMIN_EVENTS, icon: CalendarDaysIcon },
  { section: "profiles", to: ADMIN_PARTICIPANTS, icon: UsersIcon },
  { section: "feedbacks", to: ADMIN_FEEDBACKS, icon: MessageSquareIcon },
  { section: "dataviz", to: ADMIN_DATAVIZ, icon: BarChart3Icon },
  { section: "settings", to: ADMIN_SETTINGS, icon: SettingsIcon },
]

const itemClass =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"

type AdminNavProps = {
  studioUrl: string
  asaasUrl: string | null
  onNavigate?: () => void
}

function AdminNav({ studioUrl, asaasUrl, onNavigate }: AdminNavProps) {
  return (
    <nav
      aria-label={adminMenuCopy.menu}
      className="flex flex-col gap-6 grow"
    >
      <ul className="flex flex-col gap-1">
        {SECTIONS.map(({ section, to, icon: Icon }) => (
          <li key={section}>
            <NavLink
              to={to}
              // The dashboard is the parent of every admin address; only its
              // own page should light it up.
              end={to === ADMIN_DASHBOARD}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(itemClass, isActive && "bg-muted text-foreground")
              }
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {sections[section]}
            </NavLink>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1 mt-auto border-t pt-4">
        <li>
          <a
            href={studioUrl}
            target="_blank"
            rel="noreferrer"
            className={itemClass}
          >
            <ExternalLinkIcon className="size-4 shrink-0" aria-hidden />
            {external.studio}
          </a>
        </li>
        {asaasUrl && (
          <li>
            <a
              href={asaasUrl}
              target="_blank"
              rel="noreferrer"
              className={itemClass}
            >
              <ExternalLinkIcon className="size-4 shrink-0" aria-hidden />
              {external.asaas}
            </a>
          </li>
        )}
        <li>
          <Link to={HOME} onClick={onNavigate} className={itemClass}>
            <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
            {external.site}
          </Link>
        </li>
      </ul>
    </nav>
  )
}

// The site's logo leads back to the site, as it does in the site header;
// "Admin" next to it leads to the dashboard.
function AdminBrand() {
  return (
    <div className="flex items-center gap-2">
      <Link to={HOME} className="shrink-0">
        <img
          alt={adminMenuCopy.logoAlt}
          src={PositivLogo}
          className="w-auto px-2 py-1 rounded-lg max-h-8"
        />
      </Link>
      <Link to={ADMIN_DASHBOARD} className="text-lg font-bold">
        {adminMenuCopy.title}
      </Link>
    </div>
  )
}

function Breadcrumb({ trail }: { trail: Crumb[] }) {
  // A section page has a one-step path, which the menu already shows.
  if (trail.length < 2) return null

  return (
    <nav aria-label={adminMenuCopy.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-1 list-none pl-0 text-sm text-muted-foreground">
        {trail.map((crumb, index) => {
          const isLast = index === trail.length - 1
          return (
            <li
              key={`${index}-${crumb.label}`}
              className="flex items-center gap-1 min-w-0 pl-0"
            >
              {crumb.to && !isLast ? (
                <Link to={crumb.to} className="hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn(isLast && "text-foreground font-medium")}
                >
                  {crumb.label}
                </span>
              )}
              {!isLast && (
                <ChevronRightIcon className="size-3.5 shrink-0" aria-hidden />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

type AdminShellProps = {
  studioUrl: string
  asaasUrl: string | null
  trail: Crumb[]
  children: ReactNode
}

/**
 * The frame of every admin page: a fixed menu on the computer, the same menu
 * in a drawer on the phone, and the path to the page above its content.
 */
export function AdminShell({
  studioUrl,
  asaasUrl,
  trail,
  children,
}: AdminShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="flex grow min-w-0">
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r px-4 py-6 gap-6 sticky top-0 h-screen overflow-y-auto">
        <div className="px-1">
          <AdminBrand />
        </div>
        <AdminNav studioUrl={studioUrl} asaasUrl={asaasUrl} />
      </aside>

      <div className="flex flex-col grow min-w-0">
        <header className="lg:hidden sticky top-0 z-10 bg-background flex items-center gap-2 border-b px-2 py-2">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={adminMenuCopy.openMenu}
              >
                <MenuIcon className="size-5" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 px-4 py-6 gap-6">
              <SheetTitle className="px-3 text-lg font-bold">
                {adminMenuCopy.title}
              </SheetTitle>
              <SheetDescription className="sr-only">
                {adminMenuCopy.menu}
              </SheetDescription>
              <AdminNav
                studioUrl={studioUrl}
                asaasUrl={asaasUrl}
                onNavigate={() => setDrawerOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <AdminBrand />
        </header>

        <div className="px-4 lg:px-8 pb-4 flex flex-col gap-12 mb-12 py-8 min-w-0">
          <Breadcrumb trail={trail} />
          {children}
        </div>
      </div>
    </div>
  )
}
