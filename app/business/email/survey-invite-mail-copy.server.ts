import type { SurveyInviteEmailContent } from "~/business/cms/email-templates.schema"
import { type EmailTemplatesCache, loadEmailCopy } from "./email-copy.server"
import {
  type SurveyInviteCopy,
  surveyInviteCopyFallback,
} from "./survey-invite-mail-copy"
import { renderInlineBlocks } from "~/business/cms/render-inline-portable-text"

function toCopy(
  content: SurveyInviteEmailContent | null | undefined,
): SurveyInviteCopy {
  // The E-mails singleton has this email only once an Editor or the migration
  // wrote it; until then the code copy stands.
  if (!content) return surveyInviteCopyFallback
  const { subject, heading, body, cta } = content
  return { subject, heading, bodyParagraphs: renderInlineBlocks(body), cta }
}

export function loadSurveyInviteCopy(
  cache?: EmailTemplatesCache,
): Promise<SurveyInviteCopy> {
  return loadEmailCopy("survey invite", "surveyInvite", toCopy, surveyInviteCopyFallback, cache)
}
