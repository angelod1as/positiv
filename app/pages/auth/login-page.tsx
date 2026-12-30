import { useCallback, useMemo, useRef } from "react"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { redirect, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"
import { getContext } from "~/business/auth/auth.server"
import type { SignInResult } from "~/business/auth/sign-in.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { Copy } from "~/components/atoms/copy/copy"
import { Link } from "~/components/atoms/link/link"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { buildLoginQuestions } from "~/components/forms/custom/login/build-login-questions"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { renderNewDesignQuestion } from "~/components/forms/runtime/new-design-render-question"
import { AllAtOnce } from "~/components/forms/runtime/presentations/all-at-once"
import { NewDesignAllAtOnce } from "~/components/forms/runtime/presentations/new-design-all-at-once"
import type { Answers } from "~/components/forms/runtime/question.types"
import { buildSingleScreenFlow } from "~/components/forms/runtime/single-screen-flow"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { NewDesignAuthScreen } from "~/components/organisms/auth-screen/new-design-auth-screen"
import { loginCopy } from "~/copy/auth"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import { trackEvent } from "~/lib/analytics/umami"
import { safeRedirect } from "~/lib/helpers/safe-redirect"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"
import type { Route } from "./+types/login-page"

const {
  auth: { FORGOT_PASSWORD, LOGON, LOGIN_COMMIT },
  dash: { DASHBOARD },
  admin: { ADMIN_DASHBOARD },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.login.title)
}

export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const { currentUser, currentProfile, supabaseHeaders } = await getContext(
    request,
    params,
  )

  if (currentUser) {
    const home = can(currentProfile, PERMISSIONS.ADMIN_PANEL)
      ? ADMIN_DASHBOARD
      : DASHBOARD
    const targetPath = safeRedirect(
      new URL(request.url).searchParams.get("redirect_to"),
      home,
    )
    return redirect(targetPath, {
      headers: supabaseHeaders,
    })
  }

  return { systemCopy: await loadSystemCopy(authSystemCopyPage, request) }
}

const LoginPage = ({ loaderData }: Route.ComponentProps) => {
  const navigate = useNavigate()
  const newDesign = useNewDesign()
  const { copy: text, live } = useSystemCopy(
    authSystemCopyPage,
    loaderData.systemCopy,
  )

  const questions = useMemo(() => buildLoginQuestions(), [])

  // Where the sign-in said to go. Held in a ref rather than in state because
  // the run is over by the time it is read, and a render in between would only
  // redraw a form nobody is looking at any more.
  const destination = useRef(DASHBOARD)

  // Where the person was going when the guard turned them away. Carried to the
  // sign-in, which is the one that decides whether it is a place we will send
  // anybody.
  const [searchParams] = useSearchParams()
  const redirectTo = searchParams.get("redirect_to")

  const commit = useCallback(
    async (answers: Answers): Promise<SignInResult> => {
      const response = await fetch(LOGIN_COMMIT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(redirectTo ? { ...answers, redirectTo } : answers),
      })

      const result = (await response.json()) as SignInResult
      if (result.ok) {
        destination.current = result.redirectTo
        if (result.measured) {
          trackEvent("login_completed")
        } else {
          // Silence Umami before the navigation can report a pageview; the
          // root's useStopMeasuringTeam only runs after it commits.
          ;(window as unknown as Record<string, unknown>)[UMAMI_UNMEASURED] =
            true
        }
      }

      return result
    },
    [redirectTo],
  )

  const flow = useMemo(
    () => buildSingleScreenFlow(questions, commit),
    [questions, commit],
  )

  const form = (
    <FormRunner
      questions={questions}
      flow={flow}
      presentation={newDesign ? NewDesignAllAtOnce : AllAtOnce}
      renderQuestion={newDesign ? renderNewDesignQuestion : undefined}
      continueLabel={loginCopy.buttonLabel}
      pendingLabel={loginCopy.pendingButtonLabel}
      // No persistence, deliberately: the answers include a password, and
      // persistence writes them to sessionStorage.
      onDone={() => {
        toast.success(systemCopyText(text.welcomeTitle), {
          description: systemCopyText(text.welcomeBody),
          duration: 10_000,
          closeButton: true,
        })
        void navigate(destination.current)
      }}
    />
  )

  const signupPrompt = (
    <p
      className={newDesign ? undefined : "text-sm"}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a")
        ) {
          trackEvent("auth_link_clicked", {
            action: "signup",
            area: "login_page",
          })
        }
      }}
    >
      <Copy inline>{loginCopy.signupPrompt(LOGON)}</Copy>
    </p>
  )

  if (newDesign) {
    return (
      <>
        {live}
        <NewDesignAuthScreen
          title={<SystemCopy inline value={text.loginTitle} />}
          intro={
            <>
              <SystemCopy value={text.loginIntro} />
              {signupPrompt}
            </>
          }
          footer={
            <p>
              <Link to={FORGOT_PASSWORD}>{loginCopy.forgotPassword}</Link>
            </p>
          }
        >
          {form}
        </NewDesignAuthScreen>
      </>
    )
  }

  return (
    <div className={cn("flex flex-col gap-6")}>
      {live}
      <Card className="my-12">
        <CardHeader>
          <CardTitle className="text-2xl"><SystemCopy inline value={text.loginTitle} /></CardTitle>
          <CardDescription>
            <SystemCopy value={text.loginIntro} />
            {signupPrompt}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {form}
        </CardContent>
        <CardFooter>
          <p className="text-sm text-muted-foreground">
            <Link to={FORGOT_PASSWORD}>{loginCopy.forgotPassword}</Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

export default LoginPage
