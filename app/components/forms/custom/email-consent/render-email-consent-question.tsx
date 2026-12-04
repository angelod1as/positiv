import {
  fallbackSystemCopy,
  type SystemText,
} from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import type { RenderQuestion } from "~/components/forms/runtime/presentations/presentation.types"
import { renderQuestion as defaultRenderQuestion } from "~/components/forms/runtime/render-question"

/**
 * Draws a box the way the runtime would, and adds the warning right below the
 * alerts box once it is unticked, before anything is saved.
 */
export const emailConsentQuestionRenderer =
  (
    warning: SystemText = fallbackSystemCopy(sharedSystemCopyPage)
      .alertsOffWarning,
  ): RenderQuestion =>
  (args) => {
  const control = defaultRenderQuestion(args)
  if (args.question.id !== "registrationAlerts" || args.value !== false) {
    return control
  }

  return (
    <>
      {control}
      <p role="status" className="text-sm text-destructive">
        <SystemCopy inline value={warning} />
      </p>
    </>
  )
}
