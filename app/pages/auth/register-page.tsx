import { Turnstile } from "@marsidev/react-turnstile"
import { useCallback, useMemo } from "react"
import { useLoaderData, useNavigate } from "react-router"
import { buildRegisterQuestions } from "~/components/forms/custom/register/build-register-questions"
import type { RegisterResult } from "~/business/auth/auth.server"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import type { CommitResult } from "~types/forms/commit.types"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { renderNewDesignQuestion } from "~/components/forms/runtime/new-design-render-question"
import { AllAtOnce } from "~/components/forms/runtime/presentations/all-at-once"
import { NewDesignAllAtOnce } from "~/components/forms/runtime/presentations/new-design-all-at-once"
import type { RenderQuestion } from "~/components/forms/runtime/presentations/presentation.types"
import type { Answers } from "~/components/forms/runtime/question.types"
import { buildSingleScreenFlow } from "~/components/forms/runtime/single-screen-flow"
import { renderQuestion as defaultRenderQuestion } from "~/components/forms/runtime/render-question"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { NewDesignAuthScreen } from "~/components/organisms/auth-screen/new-design-auth-screen"
import { trackEvent } from "~/lib/analytics/umami"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import { getTurnstileConfig } from "~/lib/request/get-turnstile-config.server"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import { cn } from "~/lib/utils"
import type { Route } from "./+types/register-page"
import { Copy } from "~/components/atoms/copy/copy"
import { registerCopy } from "~/copy/auth"
import { metaCopy } from "~/copy/meta"

const {
  auth: { LOGIN, LOGON_EMAIL_MESSAGE, REGISTER_COMMIT },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.register.title)
}

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { siteKey } = getTurnstileConfig()
  return {
    turnstileSiteKey: siteKey,
    systemCopy: await loadSystemCopy(authSystemCopyPage, request),
  }
}

const RegisterPage = ({}: Route.ComponentProps) => {
  const { turnstileSiteKey, systemCopy } = useLoaderData<typeof loader>()
  const { copy: text, live } = useSystemCopy(authSystemCopyPage, systemCopy)
  const navigate = useNavigate()
  const newDesign = useNewDesign()

  const questions = useMemo(() => buildRegisterQuestions(), [])

  const commit = useCallback(async (answers: Answers): Promise<CommitResult> => {
    const response = await fetch(REGISTER_COMMIT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answers),
    })

    const result = (await response.json()) as RegisterResult

    if (result.ok) {
      trackEvent("signup_completed")
    } else if (result.refused === "claimed_profile") {
      trackEvent("claimed_profile_signup_blocked")
    } else if (result.refused) {
      trackEvent("signup_refused", { reason: result.refused })
    }

    return result
  }, [])

  const flow = useMemo(
    () => buildSingleScreenFlow(questions, commit),
    [questions, commit],
  )

  const renderQuestion = useCallback<RenderQuestion>(
    (args) => {
      if (args.question.id !== "captchaToken")
        return newDesign
          ? renderNewDesignQuestion(args)
          : defaultRenderQuestion(args)

      return (
        <>
          <Turnstile
            siteKey={turnstileSiteKey}
            options={{ appearance: "always" }}
            onSuccess={(token) => args.onChange(token)}
            onExpire={() => args.onChange("")}
            onError={() => args.onChange("")}
          />
          {/* Mirrors the token the widget handed over, so the e2e run can see
              that it arrived — and hand one over itself on a run that cannot
              reach Cloudflare. Hidden through the attribute rather than
              type="hidden": React only tracks changes on text inputs, so a
              hidden-typed one would take a value without ever reporting it. */}
          <input
            hidden
            // Carries the question's id so that the label the presentation
            // draws for it points at a real control rather than at nothing.
            id={args.question.id}
            type="text"
            name="captchaToken"
            value={typeof args.value === "string" ? args.value : ""}
            onChange={(event) => args.onChange(event.target.value)}
          />
        </>
      )
    },
    [turnstileSiteKey, newDesign],
  )

  const form = (
    <FormRunner
      questions={questions}
      flow={flow}
      presentation={newDesign ? NewDesignAllAtOnce : AllAtOnce}
      renderQuestion={renderQuestion}
      // No persistence, deliberately: the answers include two passwords,
      // and persistence writes them to sessionStorage.
      onDone={() => {
        void navigate(LOGON_EMAIL_MESSAGE)
      }}
    />
  )

  const loginPrompt = (
    <p
      className={newDesign ? undefined : "text-sm text-muted-foreground"}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a")
        ) {
          trackEvent("auth_link_clicked", {
            action: "login",
            area: "register_page",
          })
        }
      }}
    >
      <Copy inline>{registerCopy.loginPrompt(LOGIN)}</Copy>
    </p>
  )

  if (newDesign) {
    return (
      <>
        {live}
        <NewDesignAuthScreen
          title={<SystemCopy inline value={text.registerTitle} />}
          intro={<SystemCopy value={text.registerIntro} />}
          footer={loginPrompt}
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
          <CardTitle className="text-2xl"><SystemCopy inline value={text.registerTitle} /></CardTitle>
          <CardDescription>
            <SystemCopy value={text.registerIntro} />
          </CardDescription>
        </CardHeader>
        <CardContent>
          {form}
        </CardContent>
        <CardFooter>
          {loginPrompt}
        </CardFooter>
      </Card>
    </div>
  )
}

export default RegisterPage
