import { useCallback, useMemo } from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { getUserContext } from "~/business/auth/auth.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { buildChangePasswordQuestions } from "~/components/forms/custom/change-password/build-change-password-questions"
import { commitJson } from "~/components/forms/runtime/commit-json"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { AllAtOnce } from "~/components/forms/runtime/presentations/all-at-once"
import type { Answers } from "~/components/forms/runtime/question.types"
import { buildSingleScreenFlow } from "~/components/forms/runtime/single-screen-flow"
import { changePasswordCopy } from "~/copy/account"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { CommitResult } from "~types/forms/commit.types"
import type { Route } from "./+types/change-password-page"

const {
  dash: {
    account: { ACCOUNT, CHANGE_PASSWORD_COMMIT },
  },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.changePassword.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  await getUserContext(request, params)
  return { systemCopy: await loadSystemCopy(accountSystemCopyPage, request) }
}

const ChangePasswordPage = ({ loaderData }: Route.ComponentProps) => {
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    accountSystemCopyPage,
    loaderData.systemCopy,
  )

  const questions = useMemo(() => buildChangePasswordQuestions(), [])

  const commit = useCallback(
    async (answers: Answers): Promise<CommitResult> => {
      return commitJson(CHANGE_PASSWORD_COMMIT, answers, (pathname) =>
        void navigate(pathname),
      )
    },
    [navigate],
  )

  const flow = useMemo(
    () => buildSingleScreenFlow(questions, commit),
    [questions, commit],
  )

  return (
    <div className="flex flex-col w-full max-w-md gap-8">
      {live}
      <div>
        <h1>
          <SystemCopy inline value={text.changePasswordTitle} />
        </h1>
        <p className="text-muted-foreground">
          <SystemCopy inline value={text.changePasswordIntro} />
        </p>
      </div>

      <FormRunner
        questions={questions}
        flow={flow}
        presentation={AllAtOnce}
        continueLabel={changePasswordCopy.buttonLabel}
        pendingLabel={changePasswordCopy.pendingButtonLabel}
        // No persistence, deliberately: the answers are two passwords, and
        // persistence writes them to sessionStorage.
        onDone={() => {
          toast.success(systemCopyText(text.passwordChanged), {
            duration: 10_000,
          })
          void navigate(ACCOUNT)
        }}
      />
    </div>
  )
}

export default ChangePasswordPage
