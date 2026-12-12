// The placeholders each survey-invite copy field is allowed to use. One source
// shared by the Studio schema (publish-time validation), the zod contract
// (pnpm test:contract) and the renderer, so the three never drift apart.
export const SURVEY_INVITE_MAIL_VARIABLES = {
  subject: ["evento"],
  heading: [],
  body: ["nome", "evento", "prazo"],
  cta: [],
} as const
