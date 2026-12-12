import { formatInTimeZone } from "date-fns-tz"
import { renderTemplate } from "~/business/cms/placeholders"
import {
  type SurveyInviteCopy,
  surveyInviteCopyFallback,
} from "~/business/email/survey-invite-mail-copy"
import { SURVEY_INVITE_MAIL_VARIABLES } from "~/business/cms/survey-invite-mail.variables"
import { surveyInviteMailCopy } from "~/copy/emails/survey-invite"
import { POSITIV_URL } from "~/lib/constants/constants"
import { sanitizeHtml } from "~/lib/email/sanitize-html"
import { escapeHtml } from "~/lib/helpers/escape-html"
import { emailLink } from "~/lib/helpers/email-link"

const siteLink = (path = "") =>
  escapeHtml(
    emailLink(`${POSITIV_URL}${path}`, {
      medium: "transactional",
      campaign: "survey-invite",
    }),
  )

export type SurveyInviteMailInput = {
  displayName: string
  eventTitle: string
  eventEmoji: string | null
  surveyUrl: string
  expiresAt: string
}

/**
 * Post-Event Survey Email Template
 * Positiv Email Design System - Brand Purple Theme
 * Sent after an event to each person who attended, with their own survey link
 * SECURITY: All user-controlled fields are sanitized to prevent XSS attacks
 */
export const surveyInviteMailTemplate = (
  input: SurveyInviteMailInput,
  copy: SurveyInviteCopy = surveyInviteCopyFallback,
): string => {
  const surveyUrl = escapeHtml(input.surveyUrl)
  const displayName = sanitizeHtml(input.displayName)
  const sanitizedEmoji = sanitizeHtml(input.eventEmoji ?? "")
  const sanitizedTitle = sanitizeHtml(input.eventTitle)
  const deadline = formatInTimeZone(
    input.expiresAt,
    "America/Sao_Paulo",
    "dd/MM/yyyy",
  )

  // The Editor owns the wording; the Platform fills the values.
  const bodyValues = {
    nome: displayName,
    evento: `${sanitizedEmoji ? `${sanitizedEmoji}&nbsp;` : ""}${sanitizedTitle}`,
    prazo: deadline,
  }
  const heading = escapeHtml(
    renderTemplate(copy.heading, {}, SURVEY_INVITE_MAIL_VARIABLES.heading),
  )
  const cta = escapeHtml(
    renderTemplate(copy.cta, {}, SURVEY_INVITE_MAIL_VARIABLES.cta),
  )
  const bodyParagraphs = copy.bodyParagraphs.map((paragraph) =>
    renderTemplate(paragraph, bodyValues, SURVEY_INVITE_MAIL_VARIABLES.body),
  )

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${surveyInviteMailCopy.documentTitle}</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Nunito', 'Helvetica Neue', Arial, sans-serif;">

  <!-- Outer Wrapper: Brand Purple Gradient -->
  <div style="background-color: #853cca; background-image: linear-gradient(135deg, #4a75d2 0%, #bf03c3 100%); padding: 40px 20px;">

    <!-- Email Container -->
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" width="100%" style="max-width: 600px; margin: 0 auto;">
      <tr>
        <td>
          <div style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.2);">

            <!-- Header with Logo -->
            <div style="text-align: center; padding: 30px 24px 20px 24px; background-color: #ffffff;">
              <img src="${POSITIV_URL}positiv-logo-colors.png" alt="${surveyInviteMailCopy.logoAlt}" width="250" style="max-width: 250px; height: auto; margin: 0 auto; display: block;">
            </div>

            <!-- Main Content Area -->
            <div style="padding: 0 24px 30px 24px; color: #333333;">

              <!-- H1 -->
              <h1 style="font-family: 'DM Sans', Arial, sans-serif; font-size: 32px; font-weight: 800; color: #bf03c3; margin: 0 0 16px 0; line-height: 1.2; text-align: center;">
                ${heading}
              </h1>

              <!-- Body -->
              ${bodyParagraphs
                .map(
                  (paragraph) => `<p style="font-family: 'Nunito', Arial, sans-serif; font-size: 16px; line-height: 1.6; margin: 0 0 16px 0; color: #333;">
                ${paragraph}
              </p>`,
                )
                .join("\n\n              ")}

              <!-- CTA -->
              <div style="text-align: center; margin: 24px 0 0 0;">
                <a href="${surveyUrl}" style="display: inline-block; background-color: #bf03c3; color: #ffffff; font-family: 'DM Sans', Arial, sans-serif; font-size: 16px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 8px;">
                  ${cta}
                </a>
              </div>

            </div>

            <!-- Footer -->
            <div style="background-color: #f9f9f9; padding: 24px; text-align: center; border-top: 1px solid #e0e0e0;">
              <p style="font-family: 'Nunito', Arial, sans-serif; font-size: 14px; color: #666666; margin: 0 0 8px 0;">
                ${surveyInviteMailCopy.footer.reason}
                <a href="${siteLink()}" style="color: #bf03c3; text-decoration: none; font-weight: 700;">${surveyInviteMailCopy.footer.brand}</a>
              </p>
              <p style="font-family: 'Nunito', Arial, sans-serif; font-size: 14px; color: #666666; margin: 0;">
                <a href="${siteLink("conta")}" style="color: #666; text-decoration: underline;">${surveyInviteMailCopy.footer.settings}</a>
              </p>
            </div>

          </div>
        </td>
      </tr>
    </table>

  </div>

</body>
</html>`
}
