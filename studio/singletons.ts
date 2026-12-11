import type { DocumentActionComponent, TemplateItem } from "sanity"

import { SYSTEM_COPY_PAGES } from "../app/business/cms/system-copy-pages"

export const SITE_SETTINGS_ID = "siteSettings"

export const PAYMENT_MESSAGES_ID = "paymentMessages"

export const EMAIL_TEMPLATES_ID = "emailTemplates"

export const LIKERT_SCALE_ID = "likertScale"

export const RULES_ID = "rules"

export const POST_EVENT_SURVEY_ID = "postEventSurvey"

const singletonTypes = [
  "siteSettings",
  "paymentMessages",
  "emailTemplates",
  "likertScale",
  "rules",
  "postEventSurvey",
  ...SYSTEM_COPY_PAGES.map((page) => page.documentId),
]

const actionsSingletonsKeep = ["publish", "discardChanges", "restore"]

export function singletonActions(
  actions: DocumentActionComponent[],
  { schemaType }: { schemaType: string },
) {
  return singletonTypes.includes(schemaType)
    ? actions.filter(
        ({ action }) => action && actionsSingletonsKeep.includes(action),
      )
    : actions
}

export function withoutSingletons(templates: TemplateItem[]) {
  return templates.filter(
    ({ templateId }) => !singletonTypes.includes(templateId),
  )
}
