import { htmlToText } from "html-to-text"
import { renderTemplate } from "~/business/cms/placeholders"
import {
  type SurveyInviteCopy,
  surveyInviteCopyFallback,
} from "./survey-invite-mail-copy"
import { loadSurveyInviteCopy } from "./survey-invite-mail-copy.server"
import { SURVEY_INVITE_MAIL_VARIABLES } from "~/business/cms/survey-invite-mail.variables"
import { renderWithFallback } from "./render-with-fallback.server"
import {
  surveyInviteMailTemplate,
  type SurveyInviteMailInput,
} from "./templates/survey-invite-mail.template"

function render(input: SurveyInviteMailInput, copy: SurveyInviteCopy) {
  const html = surveyInviteMailTemplate(input, copy)
  const subject = renderTemplate(
    copy.subject,
    { evento: [input.eventEmoji, input.eventTitle].filter(Boolean).join(" ") },
    SURVEY_INVITE_MAIL_VARIABLES.subject,
  )
  return { html, subject }
}

export const formatSurveyInviteMail = async (input: SurveyInviteMailInput) => {
  const copy = await loadSurveyInviteCopy()

  const { html, subject } = renderWithFallback(
    "survey invite",
    (chosen: SurveyInviteCopy) => render(input, chosen),
    copy,
    surveyInviteCopyFallback,
  )

  return { text: htmlToText(html), html, subject }
}
