import { inputFromFormData } from "composable-functions"
import {
  type ComponentProps,
  lazy,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import {
  data,
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  redirect,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteLoaderData,
} from "react-router"
import { getToast } from "remix-toast"
import { toast as notify, Toaster } from "sonner"
import { Toaster as NewDesignToaster } from "~/components/design/toaster"
import { NewDesignContext } from "~/lib/hooks/new-design-context"
import { ENV } from "varlock/env"
import {
  isAdminPath,
  UMAMI_BEFORE_SEND,
  umamiBeforeSendScript,
} from "~/lib/analytics/admin-pages"
import { umamiRecorderLoaderScript } from "~/lib/analytics/recorder"
import { isValidCpf } from "~/lib/helpers/cpf"
import { cpfExemptionLinks } from "~/lib/helpers/cpf-exemption-link"
import { readFormData } from "~/lib/request/read-form-data.server"
import { safeRedirect } from "~/lib/helpers/safe-redirect"
import { isValidPhone } from "~/lib/helpers/phone"
import { useMarkHydrated } from "~/lib/hooks/use-mark-hydrated"
import { useStopMeasuringTeam } from "~/lib/hooks/use-stop-measuring-team"
import { useTrackEmailConfirmed } from "~/lib/hooks/use-track-email-confirmed"
import { logger, serializeError } from "~/lib/logger/logger.server"
import { Copy } from "~/components/atoms/copy/copy"
import { GlobalLoading } from "~/components/atoms/global-loading/global-loading"
import { TooltipProvider } from "~/components/ui/tooltip"
import { errorsCopy } from "~/copy/errors"
import { metaCopy } from "~/copy/meta"
import { POSITIV_EMAIL } from "~/lib/constants/constants"
import type { Route } from "./+types/root"
import "./app.css"
import { getContext } from "./business/auth/auth.server"
import { can, PERMISSIONS } from "./business/auth/permissions"
import { needsEmailConfirmation } from "./business/newsletter/email-preferences.server"
import { isDraftModeEnabled } from "./business/cms/draft-mode.server"
import {
  type DraftSnapshotQuery,
  loadDraftSnapshotQuery,
} from "./business/cms/live-loader.server"
import type { SiteSettings } from "./business/cms/site-settings.schema"
import {
  type LoadedSiteSettings,
  loadSiteSettings,
} from "./business/cms/site-settings.server"
import { siteSettingsFromDraft } from "./business/cms/site-settings-from-draft.server"
import { newsCookie } from "./lib/request/cookies.server"
import { isAgeConfirmed } from "./lib/request/age-gate.server"
import { resolveNewDesign } from "./lib/request/new-design.server"
import { type Theme, themeFromCookieHeader } from "./lib/helpers/theme"
import { AgeGate } from "./components/organisms/age-gate/age-gate"
import { Footer } from "./components/organisms/footer/footer"
import { Header } from "./components/organisms/header/header"
import { NEWS_VERSION } from "./components/organisms/news-dialog/news-utils"
import { ProfileUpdateGuard } from "./components/organisms/profile-update-guard/profile-update-guard"
import type { ProfileWithRoles } from "~types/database/entities.types"

import "@fontsource/dm-sans/400-italic.css"
import "@fontsource/dm-sans/400.css"
import "@fontsource/dm-sans/500-italic.css"
import "@fontsource/dm-sans/500.css"
import "@fontsource/dm-sans/700-italic.css"
import "@fontsource/dm-sans/700.css"
// Black, the new design's headings (WEB-140)
import "@fontsource/dm-sans/900.css"
import "@fontsource/nunito/latin-400-italic.css"
import "@fontsource/nunito/latin-ext-400-italic.css"
import "@fontsource/nunito/latin-400.css"
import "@fontsource/nunito/latin-ext-400.css"
import "@fontsource/nunito/latin-500-italic.css"
import "@fontsource/nunito/latin-ext-500-italic.css"
import "@fontsource/nunito/latin-500.css"
import "@fontsource/nunito/latin-ext-500.css"
import "@fontsource/nunito/latin-700-italic.css"
import "@fontsource/nunito/latin-ext-700-italic.css"
import "@fontsource/nunito/latin-700.css"
import "@fontsource/nunito/latin-ext-700.css"
import { sharedSystemCopyPage } from "./business/cms/system-copy-pages"
import {
  loadPublishedSystemCopy,
  loadSystemCopy,
} from "./business/cms/system-copy.server"

// Lazy so the live-mode runtime and its deps never reach a visitor's bundle.
const VisualEditing = lazy(() =>
  import("./components/pages/root/visual-editing").then((module) => ({
    default: module.VisualEditing,
  })),
)

const LiveAppShell = lazy(() =>
  import("./components/pages/root/live-app-shell").then((module) => ({
    default: module.LiveAppShell,
  })),
)

export const links: Route.LinksFunction = () => []

export function meta({}: Route.MetaArgs) {
  return [
    { title: metaCopy.root.title },
    { property: "og:title", content: metaCopy.root.title },
    {
      name: "description",
      content: metaCopy.root.description,
    },
    {
      property: "og:description",
      content: metaCopy.root.description,
    },
    {
      rel: "apple-touch-icon",
      sizes: "180x180",
      href: "/apple-touch-icon.png",
    },
    {
      rel: "icon",
      type: "image/png",
      sizes: "32x32",
      href: "/favicon-32x32.png",
    },
    {
      rel: "icon",
      type: "image/png",
      sizes: "16x16",
      href: "/favicon-16x16.png",
    },
    {
      rel: "manifest",
      sizes: "180x180",
      href: "/site.webmanifest",
    },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://www.positivparty.com/" },
    {
      property: "og:image",
      content: "https://www.positivparty.com/social.jpg",
    },
  ]
}

function liveSnapshotFrom(draft: DraftSnapshotQuery | null) {
  if (!draft) return undefined
  return {
    initial: draft.initial,
    query: draft.query,
    params: draft.params,
    clientConfig: draft.clientConfig,
  }
}

function siteSettingsFor(
  draft: DraftSnapshotQuery | null,
): Promise<LoadedSiteSettings> {
  // A null draft means the published path, or a draft read that failed and
  // degrades to the published, cached snapshot.
  return draft ? siteSettingsFromDraft(draft.initial.data) : loadSiteSettings()
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const draftMode = await isDraftModeEnabled(request)
  // Start the draft read alongside the session so the two run in parallel. A
  // failed draft fetch degrades to the published snapshot rather than taking
  // the whole response down.
  const draftQuery: Promise<DraftSnapshotQuery | null> = draftMode
    ? loadDraftSnapshotQuery(request).catch((error) => {
        logger.error("Could not load the draft snapshot", {
          error: error instanceof Error ? error.message : String(error),
        })
        return null
      })
    : Promise.resolve(null)
  const { newDesign, setCookie: newDesignCookie } =
    await resolveNewDesign(request)
  const ageConfirmed = isAgeConfirmed(request)
  const theme = themeFromCookieHeader(request.headers.get("Cookie"))

  try {
    const [{ currentProfile, currentUser, isProdInDev, supabaseHeaders }, draft] =
      await Promise.all([getContext(request, params), draftQuery])
    const liveSnapshot = liveSnapshotFrom(draft)
    const siteSettings = siteSettingsFor(draft)
    const { toast, headers } = await getToast(request)

    supabaseHeaders.forEach((value, key) => {
      headers.append(key, value)
    })
    if (newDesignCookie) headers.append("Set-Cookie", newDesignCookie)

    const cookieHeader = request.headers.get("Cookie")
    const cookie = (await newsCookie.parse(cookieHeader)) || {}

    const { showNews, newsVersion: oldNewsVersion } = cookie
    const shouldShowNews =
      Number(oldNewsVersion) < Number(NEWS_VERSION) || showNews !== "false"

    const needsProfileUpdate = currentProfile
      ? !currentProfile.race_color ||
        currentProfile.race_color.length === 0 ||
        (!currentProfile.cpf_exempt && !isValidCpf(currentProfile.cpf)) ||
        !isValidPhone(
          currentProfile.phone,
          currentProfile.phone_is_international ?? false,
        )
      : false

    const cpfExemptionLink =
      currentProfile &&
      !currentProfile.cpf_exempt &&
      !isValidCpf(currentProfile.cpf)
        ? cpfExemptionLinks({ profileId: currentProfile.id }).request
        : null

    const emailCheck = currentProfile
      ? await needsEmailConfirmation(currentProfile.id)
      : null
    if (emailCheck && !emailCheck.success) {
      logger.error("Could not tell whether the email choices are confirmed", {
        errors: emailCheck.errors.map((error) => error.message),
      })
    }

    // Only the signed-in pages a notice covers pay for its texts.
    const needsEmailCheck = emailCheck?.success === true && emailCheck.data
    const noticeCopy =
      needsProfileUpdate || needsEmailCheck
        ? await loadPublishedSystemCopy(sharedSystemCopyPage)
        : null
    // The age question's texts, for a visitor it may still cover; the draft in
    // the Studio's preview, so an Editor sees an edit as they make it.
    const ageGateCopy =
      !currentUser && !ageConfirmed
        ? await loadSystemCopy(sharedSystemCopyPage, request)
        : null

    return data(
      {
        currentUser,
        currentProfile,
        toast,
        isProdInDev,
        isThereAnyNews: shouldShowNews,
        needsProfileUpdate,
        needsEmailConfirmation: needsEmailCheck,
        cpfExemptionLink,
        noticeCopy,
        ageConfirmed,
        ageGateCopy,
        draftMode,
        liveSnapshot,
        newDesign,
        // The team is never measured: no visits, replays or heatmaps.
        measured: !can(currentProfile, PERMISSIONS.ADMIN_PANEL),
        theme,
        ...(await siteSettings),
      },
      { headers },
    )
  } catch (error) {
    if (!(error instanceof Response)) {
      logger.error("Root loader error", { error: serializeError(error) })
    }
    const draft = await draftQuery
    const headers = new Headers()
    if (newDesignCookie) headers.append("Set-Cookie", newDesignCookie)
    return data(
      {
        currentUser: null,
        currentProfile: null,
        toast: null,
        isProdInDev: null,
        isThereAnyNews: null,
        needsProfileUpdate: false,
        needsEmailConfirmation: false,
        cpfExemptionLink: null,
        noticeCopy: null,
        ageConfirmed,
        ageGateCopy: null,
        draftMode,
        liveSnapshot: liveSnapshotFrom(draft),
        newDesign,
        // No profile reaches this branch, so there is nobody to leave out.
        measured: true,
        theme,
        ...(await siteSettingsFor(draft)),
      },
      { headers },
    )
  }
}

export async function action({ request }: Route.ActionArgs) {
  const cookieHeader = request.headers.get("Cookie")
  const cookie = (await newsCookie.parse(cookieHeader)) || {}
  const formData = inputFromFormData(await readFormData(request.clone()))
  const { intent, thisUrl, newsVersion: submittedNewsVersion } = formData

  if (
    cookie.showNews === "false" &&
    cookie.newsVersion === submittedNewsVersion
  ) {
    return
  }

  if (intent === "news-update" && thisUrl) {
    if (submittedNewsVersion) {
      cookie.showNews = "false"
      cookie.newsVersion = submittedNewsVersion
    }

    return redirect(safeRedirect(thisUrl as string, "/"), {
      headers: {
        "Set-Cookie": await newsCookie.serialize(cookie),
      },
    })
  }
}

export function Layout(props: { children: ReactNode }) {
  const { pathname } = useLocation()
  // The new design's tokens only apply under this attribute. The admin keeps
  // the current look until it joins the design system in its own ticket.
  const rootData = useRouteLoaderData<typeof loader>("root")
  const newDesign = Boolean(rootData?.newDesign) && !isAdminPath(pathname)
  // Without root data (the error boundary) nobody is known, so the page is
  // measured as for a visitor.
  const measured = rootData?.measured !== false
  // Today's design is light only. The new one follows the system unless the
  // person chose a theme, and the server renders that choice so nothing
  // flashes on load.
  const theme = newDesign ? (rootData?.theme ?? undefined) : "light"

  return (
    <html
      lang="pt-BR"
      data-theme={theme}
      data-design={newDesign ? "new" : undefined}
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="color-scheme"
          content={newDesign ? "light dark" : "only light"}
        />
        <Meta />
        <Links />
        {measured &&
          !isAdminPath(pathname) &&
          ENV.VITE_UMAMI_WEBSITE_ID &&
          ENV.VITE_UMAMI_URL && (
            <>
              <script
                dangerouslySetInnerHTML={{ __html: umamiBeforeSendScript }}
              />
              <script
                defer
                src={`${ENV.VITE_UMAMI_URL}/script.js`}
                data-website-id={ENV.VITE_UMAMI_WEBSITE_ID}
                data-before-send={UMAMI_BEFORE_SEND}
              />
              <script
                dangerouslySetInnerHTML={{
                  __html: umamiRecorderLoaderScript(
                    ENV.VITE_UMAMI_URL,
                    ENV.VITE_UMAMI_WEBSITE_ID,
                  ),
                }}
              />
            </>
          )}
      </head>
      <body className="h-screen flex flex-col">
        <TooltipProvider delayDuration={0}>
          {newDesign ? (
            <NewDesignToaster />
          ) : (
            <Toaster richColors position="top-center" />
          )}
          <GlobalLoading />
          {props.children}
          <ScrollRestoration />
          <Scripts />
        </TooltipProvider>
      </body>
    </html>
  )
}

type AppShellProps = {
  profile: ProfileWithRoles | null
  userEmail?: string
  isProdInDev: boolean | null | undefined
  isThereAnyNews: boolean
  needsProfileUpdate: boolean
  needsEmailConfirmation: boolean
  cpfExemptionLink: string | null
  noticeCopy: ComponentProps<typeof ProfileUpdateGuard>["text"]
  currentPath: string
  siteSettings: SiteSettings | null
  editorialSystemUnavailable: boolean
  newDesign: boolean
  theme: Theme | null
}

// Effect-free chrome, so re-rendering it as live edits arrive is side-effect
// free. Fed the loader value for visitors or the live value in draft mode.
function AppShell({
  profile,
  userEmail,
  isProdInDev,
  isThereAnyNews,
  needsProfileUpdate,
  needsEmailConfirmation,
  cpfExemptionLink,
  noticeCopy,
  currentPath,
  siteSettings,
  editorialSystemUnavailable,
  newDesign,
  theme,
}: AppShellProps) {
  // The admin carries its own menu, so the site's header and footer stay out.
  const isAdmin = isAdminPath(currentPath)

  return (
    <>
      {!isAdmin && (
        <Header
          isProdInDev={Boolean(isProdInDev)}
          profile={profile}
          userEmail={userEmail}
          isThereAnyNews={isThereAnyNews}
          navigation={siteSettings?.navigation}
          mainNavigation={siteSettings?.mainNavigation}
          theme={theme}
          notice={siteSettings?.notice}
          editorialSystemUnavailable={editorialSystemUnavailable}
          newDesign={newDesign}
        />
      )}
      <ProfileUpdateGuard
        currentProfile={profile}
        currentPath={currentPath}
        needsProfileUpdate={needsProfileUpdate}
        needsEmailConfirmation={needsEmailConfirmation}
        cpfExemptionLink={cpfExemptionLink}
        text={noticeCopy}
      />
      <div
        className={
          isAdmin
            ? "flex flex-col grow"
            : "flex flex-col grow mt-[var(--site-header-height,4rem)]"
        }
      >
        <NewDesignContext value={newDesign && !isAdmin}>
          <Outlet />
        </NewDesignContext>
      </div>
      {!isAdmin && (
        <Footer
          isThereAnyNews={isThereAnyNews}
          currentProfile={profile}
          siteSettings={siteSettings}
          newDesign={newDesign}
        />
      )}
    </>
  )
}

export default function App({ loaderData }: Route.ComponentProps) {
  const {
    currentUser,
    currentProfile,
    toast,
    isProdInDev,
    isThereAnyNews = false,
    needsProfileUpdate = false,
    needsEmailConfirmation = false,
    cpfExemptionLink = null,
    noticeCopy = null,
    ageConfirmed = false,
    ageGateCopy = null,
    siteSettings,
    editorialSystemUnavailable = false,
    draftMode = false,
    liveSnapshot,
    measured = true,
    newDesign = false,
    theme = null,
  } = loaderData

  const location = useLocation()

  useMarkHydrated()
  useTrackEmailConfirmed()
  useStopMeasuringTeam(measured)

  useEffect(() => {
    if (toast?.type) {
      notify(toast.message, {
        ...toast,
        closeButton:
          toast.closeButton ?? (toast.duration ? toast.duration > 5000 : false),
      })
    }
  }, [toast])

  // Live Site Settings swap in place; the shell stays put so loading the live
  // chunk never remounts it. undefined means no live value has arrived yet.
  // The live value only applies while its snapshot is present — if a later
  // navigation drops liveSnapshot, the chrome reverts to the loader value
  // rather than keeping a stale live one.
  const [liveSiteSettings, setLiveSiteSettings] = useState<
    SiteSettings | null | undefined
  >(undefined)
  const activeSiteSettings =
    liveSnapshot && liveSiteSettings !== undefined
      ? liveSiteSettings
      : siteSettings

  return (
    <>
      <AppShell
        profile={currentProfile}
        userEmail={currentUser?.email ?? undefined}
        isProdInDev={isProdInDev}
        isThereAnyNews={isThereAnyNews ?? false}
        needsProfileUpdate={needsProfileUpdate}
        needsEmailConfirmation={needsEmailConfirmation}
        cpfExemptionLink={cpfExemptionLink}
        noticeCopy={noticeCopy}
        currentPath={location.pathname}
        siteSettings={activeSiteSettings}
        editorialSystemUnavailable={editorialSystemUnavailable}
        newDesign={newDesign}
        theme={theme}
      />
      <AgeGate
        signedIn={Boolean(currentUser)}
        confirmed={ageConfirmed}
        copy={ageGateCopy}
      />
      {draftMode && liveSnapshot && (
        <Suspense fallback={null}>
          <LiveAppShell
            snapshot={liveSnapshot}
            onSiteSettings={setLiveSiteSettings}
          />
          <VisualEditing clientConfig={liveSnapshot.clientConfig} />
        </Suspense>
      )}
    </>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (typeof document !== "undefined") console.error("ERROR BOUNDARY", error)
  let message: string = errorsCopy.boundary.title
  let details = <Copy>{errorsCopy.boundary.details(POSITIV_EMAIL)}</Copy>
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message =
      error.status === 404
        ? errorsCopy.boundary.notFoundTitle
        : errorsCopy.boundary.genericTitle
    details =
      error.status === 404 ? (
        <p>{errorsCopy.boundary.notFound}</p>
      ) : error.statusText ? (
        <p>{error.statusText}</p>
      ) : (
        details
      )
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = <p>{error.message}</p>
    stack = error.stack
  }

  return (
    <div className="flex flex-col grow mt-[var(--site-header-height,4rem)]">
      <Header profile={null} isThereAnyNews={false} />
      <main className="grow flex flex-col justify-center items-center">
        <div className="max-w-2xl">
          <h1>{message}</h1>
          <div className="[&_ul]:list-disc">{details}</div>
          {stack && (
            <pre className="w-full p-4 overflow-x-auto">
              <code>{stack}</code>
            </pre>
          )}
        </div>
      </main>
      <Footer isThereAnyNews={false} currentProfile={null} />
    </div>
  )
}
