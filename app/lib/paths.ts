////////
// PUBLIC
////////
const HOME = "/"
const LOGIN = "/entrar"
const FORGOT_PASSWORD = `${LOGIN}/esqueci`
const LOGON = "/registrar"
const LOGON_EMAIL_MESSAGE = `${LOGON}/confirmar-email`
const REGISTRATION_ERROR = `${LOGON}/erro`
const LOGON_CALLBACK = "/auth/confirm"
const LOGON_CONFIRM = `${LOGON}/confirm`
const CODE_OF_CONDUCT = `/codigo-de-conduta`
const INVITE = (token: string) => `/convite/${token}`
const FEEDBACK = `/feedback`
const FEEDBACK_COMMIT = "/api/feedback"
const EMAILS = "/emails"
const EMAILS_COMMIT = "/api/emails"
const SURVEY = (eventId: string) => `/pesquisa/${eventId}`
const SURVEY_ANSWERS = (eventId: string) => `${SURVEY(eventId)}/respostas`
const SURVEY_COMMIT = (eventId: string) => `/api/pesquisa/${eventId}`
const AGE_CONFIRM_COMMIT = "/api/maior-de-18"

////////
// PRIVATE
////////
const DASHBOARD = "/dashboard"
const RULES = `${DASHBOARD}/regras`
const MY_PARTIES = `${DASHBOARD}/minhas-festas`
const DOWNLOAD_CALENDAR = (eventId: string) =>
  `${DASHBOARD}/download-calendar/${eventId}`

// ACCOUNT
const ACCOUNT = `/conta`
const CHANGE_PASSWORD = `${ACCOUNT}/mudar-senha`
const BASIC_DATA = `${ACCOUNT}/dados-basicos`
const AGREE_TO_TERMS = `${ACCOUNT}/termos-e-condicoes`
const ACCOUNT_READY = `${ACCOUNT}/tudo-pronto`
const LIKERT = `${ACCOUNT}/escala`
const LIKERT_ANSWER = `${LIKERT}/responder`
const LIKERT_ANSWER_BEFORE_APPLYING = (eventId: string) =>
  `${LIKERT_ANSWER}?evento=${eventId}`
const LIKERT_SUBMISSION = (id: string) => `${LIKERT}/${id}`

//// USER
// EVENTS
const EVENT_VIEW = (id: string) => `${DASHBOARD}/${id}`
const EVENT_RULES = (id: string) => `${EVENT_VIEW(id)}/regras`
const EVENT_DATA = (id: string) => `${EVENT_VIEW(id)}/dados`
const EVENT_RULES_QUIZ_CHECK = (id: string) => `/api/events/${id}/rules-quiz`
const EVENT_APPLICATION_COMMIT = (id: string) =>
  `/api/events/${id}/application`
const EVENT_APPLICATION_SENT = (id: string) =>
  `${EVENT_VIEW(id)}/candidatura-enviada`
const REGISTER_COMMIT = "/api/auth/register"
const LOGIN_COMMIT = "/api/auth/login"
const FORGOT_PASSWORD_COMMIT = "/api/auth/esqueci-senha"
const BASIC_DATA_COMMIT = "/api/account/dados-basicos"
const CHANGE_PASSWORD_COMMIT = "/api/account/mudar-senha"
const TERMS_COMMIT = "/api/account/termos"
const LIKERT_COMMIT = "/api/account/escala"

//// ADMIN
const ADMIN_DASHBOARD = "/admin"
// PARTICIPANTS
const ADMIN_PARTICIPANTS = `${ADMIN_DASHBOARD}/perfis`
const ADMIN_VIEW_PARTICIPANT = (profileId: string) =>
  `${ADMIN_PARTICIPANTS}/${profileId}`
const ADMIN_VIEW_LIKERT_SUBMISSION = (
  profileId: string,
  submissionId: string,
  eventId?: string | null,
) =>
  `${ADMIN_VIEW_PARTICIPANT(profileId)}/escala/${submissionId}${eventId ? `?evento=${eventId}` : ""}`
// FEEDBACKS
const ADMIN_FEEDBACKS = `${ADMIN_DASHBOARD}/feedbacks`
const ADMIN_FEEDBACK_STATUS_COMMIT = "/api/admin/feedback-status"
// DATAVIZ
const ADMIN_DATAVIZ = `${ADMIN_DASHBOARD}/numeros`
// SETTINGS
const ADMIN_SETTINGS = `${ADMIN_DASHBOARD}/configuracoes`
// EVENTS
const ADMIN_EVENTS = `${ADMIN_DASHBOARD}/eventos`
const ADMIN_VIEW_EVENT = (id: string) => `${ADMIN_EVENTS}/${id}`
const ADMIN_EDIT_EVENT = (id: string) => `${ADMIN_EVENTS}/novo/${id}`
const ADMIN_CREATE_EVENT = `${ADMIN_EVENTS}/novo`
const ADMIN_EVENT_COMMIT = "/api/admin/event"
const ADMIN_EVENT_STATUS_COMMIT = (id: string) =>
  `/api/admin/event-status/${id}`
const ADMIN_EVENT_PARTICIPANT_COMMIT = "/api/admin/event-participant"
const ADMIN_EVENT_INVITE_COMMIT = "/api/admin/event-invite"
const ADMIN_EVENT_ADD_PARTICIPANTS_COMMIT = "/api/admin/event-add-participants"
const ADMIN_EVENT_DEMOGRAPHICS_COMMIT = (id: string) =>
  `/api/admin/event-demographics/${id}`
const ADMIN_EVENT_VIEW_PARTICIPANT = (eventId: string, participantId: string) =>
  `${ADMIN_EVENTS}/${eventId}/participantes/${participantId}`
const ADMIN_EVENT_SURVEY_DISCUSS_COMMIT = (eventId: string) =>
  `/api/admin/survey-discuss/${eventId}`

//// PAYMENT
const PAYMENT = (paymentId: string) => `/pagamento/${paymentId}`
const PAYMENT_THANKS = (paymentId: string) => `${PAYMENT(paymentId)}/obrigado`
const PAYMENT_TOKEN = (token: string) => `/pagamento/t/${token}`
const PAYMENT_TOKEN_THANKS = (token: string) =>
  `${PAYMENT_TOKEN(token)}/obrigado`
const PAYMENT_CPF_COMMIT = "/api/payment/cpf"

const paths = {
  root: {
    HOME,
    CODE_OF_CONDUCT,
    INVITE,
    FEEDBACK,
    FEEDBACK_COMMIT,
    EMAILS,
    EMAILS_COMMIT,
    SURVEY,
    SURVEY_ANSWERS,
    SURVEY_COMMIT,
    AGE_CONFIRM_COMMIT,
  },
  admin: {
    ADMIN_DASHBOARD,
    ADMIN_PARTICIPANTS,
    ADMIN_VIEW_PARTICIPANT,
    ADMIN_VIEW_LIKERT_SUBMISSION,
    ADMIN_FEEDBACKS,
    ADMIN_FEEDBACK_STATUS_COMMIT,
    ADMIN_DATAVIZ,
    ADMIN_SETTINGS,
    events: {
      ADMIN_EDIT_EVENT,
      ADMIN_VIEW_EVENT,
      ADMIN_EVENTS,
      ADMIN_CREATE_EVENT,
      ADMIN_EVENT_COMMIT,
      ADMIN_EVENT_STATUS_COMMIT,
      ADMIN_EVENT_PARTICIPANT_COMMIT,
      ADMIN_EVENT_INVITE_COMMIT,
      ADMIN_EVENT_ADD_PARTICIPANTS_COMMIT,
      ADMIN_EVENT_DEMOGRAPHICS_COMMIT,
      ADMIN_EVENT_VIEW_PARTICIPANT,
      ADMIN_EVENT_SURVEY_DISCUSS_COMMIT,
    },
  },
  auth: {
    LOGIN,
    FORGOT_PASSWORD,
    LOGON,
    LOGON_CALLBACK,
    LOGON_CONFIRM,
    LOGON_EMAIL_MESSAGE,
    REGISTRATION_ERROR,
    REGISTER_COMMIT,
    LOGIN_COMMIT,
    FORGOT_PASSWORD_COMMIT,
  },
  payment: {
    PAYMENT,
    PAYMENT_THANKS,
    PAYMENT_TOKEN,
    PAYMENT_TOKEN_THANKS,
    PAYMENT_CPF_COMMIT,
  },
  dash: {
    DASHBOARD,
    account: {
      ACCOUNT,
      CHANGE_PASSWORD,
      CHANGE_PASSWORD_COMMIT,
      BASIC_DATA,
      BASIC_DATA_COMMIT,
      TERMS_COMMIT,
      ACCOUNT_READY,
      LIKERT,
      LIKERT_ANSWER,
      LIKERT_ANSWER_BEFORE_APPLYING,
      LIKERT_SUBMISSION,
      LIKERT_COMMIT,
    },
    events: {
      EVENT_VIEW,
      EVENT_RULES,
      EVENT_RULES_QUIZ_CHECK,
      EVENT_APPLICATION_COMMIT,
      EVENT_DATA,
      EVENT_APPLICATION_SENT,
    },
    participant: {
      DASHBOARD,
      MY_PARTIES,
      DOWNLOAD_CALENDAR,
      AGREE_TO_TERMS,
      RULES,
    },
  },
}

export default paths
