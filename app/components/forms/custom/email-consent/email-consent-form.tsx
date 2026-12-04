import { useMemo } from "react"
import type { EmailPreferences } from "~/business/newsletter/email-preferences-schema"
import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
} from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import type { CommitFn } from "~/components/forms/runtime/commit.types"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { AllAtOnce } from "~/components/forms/runtime/presentations/all-at-once"
import { buildSingleScreenFlow } from "~/components/forms/runtime/single-screen-flow"
import { emailConsentCopy } from "~/copy/emails"
import { buildEmailConsentQuestions } from "./build-email-consent-questions"
import { emailConsentQuestionRenderer } from "./render-email-consent-question"

type EmailConsentFormProps = {
  initialPreferences: EmailPreferences
  commit: CommitFn
  onDone: () => void
  text?: Texts<keyof typeof sharedSystemCopyPage.fields>
}

/**
 * The email permissions, one component wherever they are asked: the "Seus
 * e-mails" page and the terms (WEB-54). Saving with nothing changed still
 * commits: seeing the choices and saving is confirming them.
 */
export const EmailConsentForm = ({
  initialPreferences,
  commit,
  onDone,
  text = fallbackSystemCopy(sharedSystemCopyPage),
}: EmailConsentFormProps) => {
  const questions = useMemo(() => buildEmailConsentQuestions(), [])
  const renderQuestion = useMemo(
    () => emailConsentQuestionRenderer(text.alertsOffWarning),
    [text.alertsOffWarning],
  )
  const flow = useMemo(
    () => buildSingleScreenFlow(questions, commit),
    [questions, commit],
  )

  return (
    <div className="flex flex-col gap-8">
      <div className="text-muted-foreground">
        <SystemCopy value={text.emailsAlwaysSent} />
      </div>
      <FormRunner
        questions={questions}
        flow={flow}
        presentation={AllAtOnce}
        renderQuestion={renderQuestion}
        initialAnswers={initialPreferences}
        continueLabel={emailConsentCopy.save}
        pendingLabel={emailConsentCopy.saving}
        onDone={onDone}
      />
    </div>
  )
}
