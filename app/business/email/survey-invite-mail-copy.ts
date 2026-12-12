import { surveyInviteMailContent } from "~/copy/emails/survey-invite"
import { renderInlineBlocks } from "~/business/cms/render-inline-portable-text"

export type SurveyInviteCopy = {
  subject: string
  heading: string
  bodyParagraphs: string[]
  cta: string
}

export const surveyInviteCopyFallback: SurveyInviteCopy = {
  subject: surveyInviteMailContent.subject,
  heading: surveyInviteMailContent.heading,
  bodyParagraphs: renderInlineBlocks(surveyInviteMailContent.body),
  cta: surveyInviteMailContent.cta,
}
