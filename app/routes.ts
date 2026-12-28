import {
  type RouteConfig,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes"

// Development-only routes. Evaluated when the route config is built, so in a
// production build the module is never referenced and never bundled.
const devOnly: RouteConfig =
  process.env.NODE_ENV === "production"
    ? []
    : [
        route("/dev/form-runtime", "pages/dev/form-runtime-demo.tsx"),
        route("/dev/design", "pages/dev/design.tsx"),
      ]

export default [
  ...devOnly,

  // API ROUTES (internal endpoints)
  route("/api/process-campaigns", "pages/api/process-campaigns.ts"),
  route("/api/retry-newsletter-syncs", "pages/api/retry-newsletter-syncs.ts"),
  route("/api/sync-listmonk-unsubscribes", "pages/api/sync-listmonk-unsubscribes.ts"),
  route("/api/emails", "pages/api/emails.ts"),
  route("/api/sync-veterans-list", "pages/api/sync-veterans-list.ts"),
  route("/api/sync-registration-alerts-list", "pages/api/sync-registration-alerts-list.ts"),
  route(
    "/api/process-pre-opening-reminders",
    "pages/api/process-pre-opening-reminders.ts",
  ),
  route("/api/retry-payment-emails", "pages/api/retry-payment-emails.ts"),
  route("/api/sync-payment-refunds", "pages/api/sync-payment-refunds.ts"),
  route("/api/payment/webhook", "pages/api/payment/webhook.ts"),
  route("/api/events/:id/rules-quiz", "pages/api/events/verify-rules-quiz.ts"),
  route(
    "/api/events/:id/application",
    "pages/api/events/submit-application.ts",
  ),
  route("/api/auth/register", "pages/api/auth/register.ts"),
  route("/api/auth/login", "pages/api/auth/login.ts"),
  route("/api/auth/esqueci-senha", "pages/api/auth/forgot-password.ts"),
  route("/api/account/dados-basicos", "pages/api/account/basic-data.ts"),
  route("/api/account/mudar-senha", "pages/api/account/change-password.ts"),
  route("/api/account/termos", "pages/api/account/terms.ts"),
  route("/api/account/escala", "pages/api/account/likert.ts"),
  route("/api/feedback", "pages/api/feedback.ts"),
  route("/api/pesquisa/:festa", "pages/api/survey/submit-survey.ts"),
  route("/api/maior-de-18", "pages/api/age-gate.ts"),
  route("/api/payment/cpf", "pages/api/payment/cpf.ts"),
  route("/api/admin/event", "pages/api/admin/event.ts"),
  route(
    "/api/admin/event-status/:id",
    "pages/api/admin/event-status.ts",
  ),
  route(
    "/api/admin/event-participant",
    "pages/api/admin/event-participant.ts",
  ),
  route("/api/admin/event-invite", "pages/api/admin/event-invite.ts"),
  route(
    "/api/admin/event-add-participants",
    "pages/api/admin/event-add-participants.ts",
  ),
  route(
    "/api/admin/event-demographics/:id",
    "pages/api/admin/event-demographics.ts",
  ),
  route("/api/admin/feedback-status", "pages/api/admin/feedback-status.ts"),
  route("/api/admin/survey-discuss/:id", "pages/api/admin/survey-discuss.ts"),
  route("/robots.txt", "pages/robots[.txt].ts"),
  route("/sitemap.xml", "pages/sitemap[.xml].ts"),

  // Draft-mode handshake for Sanity's Presentation tool
  route("/api/preview-mode/enable", "pages/api/preview-mode/enable.ts"),
  route("/api/preview-mode/disable", "pages/api/preview-mode/disable.ts"),

  // PUBLIC
  index("pages/page/page.tsx", { id: "homepage" }),
  route("/auth/confirm", "pages/auth/confirm.tsx"),
  route("/convite/:token", "pages/invite/invite-page.tsx"),
  layout("pages/payment/layout.tsx", { id: "payment-token-layout" }, [
    route("/pagamento/t/:token", "pages/payment/payment-token-page.tsx"),
    route(
      "/pagamento/t/:token/obrigado",
      "pages/payment/payment-token-thanks-page.tsx",
    ),
  ]),
  route("/newsletter/unsubscribe", "pages/newsletter/unsubscribe.tsx"),
  route("/emails", "pages/emails/emails-page.tsx"),
  layout("pages/auth/layout.tsx", [
    route("/feedback", "pages/public/feedback-page.tsx"),
    ...prefix("/entrar", [
      index("pages/auth/login-page.tsx"),
      route("/esqueci", "pages/auth/forgot-password-page.tsx"),
    ]),
    ...prefix("/registrar", [
      index("pages/auth/register-page.tsx"),
      route("/confirmar-email", "pages/auth/confirm-email-message-page.tsx"),
      route("/erro", "pages/auth/registration-error-page.tsx"),
    ]),
  ]),

  // PRIVATE
  layout("pages/guard/private.tsx", [
    ...prefix("dashboard", [
      layout("pages/dashboard/layout.tsx", [
        index("pages/dashboard/dashboard-page.tsx"),
        route("minhas-festas", "pages/dashboard/my-parties-page.tsx"),
      ]),
      layout("pages/events/layout.tsx", [
        // Root
        route(":id/", "pages/events/event.tsx"),
        // Step 1
        route(
          ":id/regras",
          "pages/events/application/rules/event-rules-page.tsx",
        ),
        // Step 2
        route(
          ":id/dados",
          "pages/events/application/user-data/event-user-data.tsx",
        ),
        // Confirmation
        route(
          ":id/candidatura-enviada",
          "pages/events/application/confirmation/event-application-confirmation-page.tsx",
        ),
      ]),

      route("regras", "pages/dashboard/rules-page.tsx"),

      route(
        "/download-calendar/:eventId",
        "pages/dashboard/download-calendar.route.tsx",
      ),
    ]),

    layout("pages/payment/layout.tsx", [
      ...prefix("pagamento", [
        route("/:paymentId", "pages/payment/payment-page.tsx"),
        route("/:paymentId/obrigado", "pages/payment/payment-thanks-page.tsx"),
      ]),
    ]),

    // COMMON
    layout("pages/account/layout.tsx", [
      route("/pesquisa/:festa", "pages/survey/survey-page.tsx"),
      route(
        "/pesquisa/:festa/respostas",
        "pages/survey/survey-answers-page.tsx",
      ),
      ...prefix("conta", [
        index("pages/account/account-page.tsx"),
        route(
          "/termos-e-condicoes",
          "pages/dashboard/agree-to-terms-page/agree-to-terms-page.tsx",
        ),
        route("/mudar-senha", "pages/account/change-password-page.tsx"),
        route("/dados-basicos", "pages/account/basic-data/basic-data-page.tsx"),
        route("/tudo-pronto", "pages/account/account-ready-page.tsx"),
        route("/escala", "pages/account/likert/likert-page.tsx"),
        route(
          "/escala/responder",
          "pages/account/likert/likert-answer-page.tsx",
        ),
        route(
          "/escala/:submissionId",
          "pages/account/likert/likert-submission-page.tsx",
        ),
      ]),
    ]),
  ]),

  // ADMIN
  layout("pages/guard/admin.tsx", [
    ...prefix("admin", [
      layout("pages/admin/layout.tsx", [
        index("pages/admin/dashboard/dashboard-page.tsx"),
        // Global profiles listing
        route("perfis", "pages/admin/participants/participants-page.tsx"),
        // View single profile
        route(
          "perfis/:profileId",
          "pages/admin/participants/view-profile-page.tsx",
        ),
        // One Likert submission of a profile
        route(
          "perfis/:profileId/escala/:submissionId",
          "pages/admin/participants/likert-submission-page.tsx",
        ),
        // Old address of the profile pages
        route(
          "participantes/*",
          "pages/redirect/admin-participants-redirect-page.tsx",
        ),
        // Feedbacks
        route("feedbacks", "pages/admin/feedbacks/feedbacks-page.tsx"),
        // Dataviz
        route("numeros", "pages/admin/dataviz/dataviz-page.tsx"),
        // Configurações
        route("configuracoes", "pages/admin/settings/settings-page.tsx"),
        ...prefix("eventos", [
          // Eventos
          index("pages/admin/events/events-page.tsx"),
          // Ver evento
          route(
            "/:id?",
            "pages/admin/events/view-event-page/view-event-page.tsx",
          ),
          // Criar ou Editar
          route("/novo/:id?", "pages/admin/events/create-edit-event.tsx"),
          // Participante vs Evento
          route(
            "/:eventId/participantes/:profileId",
            "pages/admin/events/view-event-participant/view-event-participant.tsx",
          ),
        ]),
      ]),
    ]),
  ]),

  // PAGES: every other address is a Page from the CMS. Keep this last.
  route("*", "pages/page/page.tsx"),
] satisfies RouteConfig
