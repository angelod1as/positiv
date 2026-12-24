// Relative imports, not the ~ alias: the Studio package imports this module to
// generate its system copy fields, and its build cannot resolve ~.
import { accountSystemCopy } from "../../copy/system/account"
import { authSystemCopy } from "../../copy/system/auth"
import { dashboardSystemCopy } from "../../copy/system/dashboard"
import { likertSystemCopy } from "../../copy/system/likert"
import { paymentSystemCopy } from "../../copy/system/payment"
import { rulesSystemCopy } from "../../copy/system/rules"
import { sharedSystemCopy } from "../../copy/system/shared"
import { surveySystemCopy } from "../../copy/system/survey"
import paths from "../../lib/paths"

const {
  root: { HOME, INVITE, EMAILS, FEEDBACK, SURVEY, SURVEY_ANSWERS },
  auth: {
    LOGIN,
    FORGOT_PASSWORD,
    LOGON,
    LOGON_EMAIL_MESSAGE,
    REGISTRATION_ERROR,
    LOGON_CALLBACK,
  },
  dash: {
    account: {
      ACCOUNT,
      CHANGE_PASSWORD,
      BASIC_DATA,
      ACCOUNT_READY,
      LIKERT_ANSWER,
    },
    DASHBOARD,
    participant: { AGREE_TO_TERMS, RULES, MY_PARTIES },
    events: { EVENT_RULES, EVENT_DATA, EVENT_APPLICATION_SENT },
  },
  payment: { PAYMENT, PAYMENT_THANKS },
} = paths

// A screen whose address carries an id is shown with a placeholder for it.
const ANY_EVENT = "[evento]"

// A long text also takes headings and lists.
export type SystemCopyFormat = "plain" | "rich" | "long"

export type SystemCopyField = {
  readonly title: string
  readonly description: string
  readonly format: SystemCopyFormat
  readonly variables: readonly string[]
  readonly section: string
}

// A part of the document, titled after the screen whose texts it holds.
export type SystemCopySection = { readonly title: string; readonly path: string }

export type SystemCopyPage<Key extends string = string> = {
  readonly documentId: string
  // The Studio type of a document the texts join; without it the page gets a
  // document type of its own, named after documentId.
  readonly documentType?: string
  readonly title: string
  readonly sections: Readonly<Record<string, SystemCopySection>>
  readonly fallback: Readonly<Record<Key, string>>
  readonly fields: Readonly<Record<Key, SystemCopyField>>
}

const plain = (
  section: string,
  title: string,
  description: string,
): SystemCopyField => ({
  title,
  description,
  format: "plain",
  variables: [],
  section,
})

const rich = (
  section: string,
  title: string,
  description: string,
): SystemCopyField => ({ ...plain(section, title, description), format: "rich" })

const long = (
  section: string,
  title: string,
  description: string,
): SystemCopyField => ({ ...plain(section, title, description), format: "long" })

export const likertSystemCopyPage = {
  documentId: "likertScale",
  documentType: "likertScale",
  title: "Escala de Likert",
  sections: {
    answer: { title: "Afirmações", path: LIKERT_ANSWER },
    history: { title: "Histórico", path: MY_PARTIES },
  },
  fallback: likertSystemCopy,
  fields: {
    title: plain(
      "answer",
      "Título",
      "No topo desta tela e do histórico.",
    ),
    answerIntro: rich(
      "answer",
      "Texto antes das perguntas",
      "No topo da tela, antes da primeira afirmação.",
    ),
    beforeApplying: plain(
      "answer",
      "Aviso antes da inscrição",
      "No topo da tela, só quando a pessoa chega pela inscrição num evento e responder a escala é obrigatório.",
    ),
    unavailable: plain(
      "answer",
      "Escala indisponível",
      "No lugar das afirmações, quando a escala não está publicada ou não pôde ser lida. Também aparece como erro ao enviar.",
    ),
    scaleChanged: plain(
      "answer",
      "Escala mudou",
      "Como erro ao enviar, quando as afirmações mudaram enquanto a pessoa respondia.",
    ),
    sent: plain(
      "history",
      "Confirmação de envio",
      "No topo do histórico, logo depois que a pessoa envia as respostas.",
    ),
    historyIntro: plain(
      "history",
      "Introdução do histórico",
      "No topo do histórico, antes da lista de envios.",
    ),
    empty: plain(
      "history",
      "Histórico vazio",
      "No lugar da lista de envios, quando a pessoa ainda não respondeu a escala.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof likertSystemCopy>

export const authSystemCopyPage = {
  documentId: "systemCopyAuth",
  title: "Entrar e criar conta",
  sections: {
    login: { title: "Entrar", path: LOGIN },
    forgot: { title: "Esqueci minha senha", path: FORGOT_PASSWORD },
    register: { title: "Criar conta", path: LOGON },
    confirmEmail: { title: "Confirme sua conta", path: LOGON_EMAIL_MESSAGE },
    registrationError: { title: "Erro ao criar conta", path: REGISTRATION_ERROR },
    link: { title: "Link do e-mail", path: LOGON_CALLBACK },
    logout: { title: "Ao sair", path: HOME },
  },
  fallback: authSystemCopy,
  fields: {
    loginTitle: plain(
      "login",
      "Título",
      "No topo do cartão de entrar.",
    ),
    loginIntro: plain(
      "login",
      "Introdução",
      "Embaixo do título, antes do formulário de entrar.",
    ),
    welcomeTitle: plain(
      "login",
      "Boas-vindas",
      "Título do aviso que aparece no canto da tela logo depois de entrar.",
    ),
    welcomeBody: plain(
      "login",
      "Texto das boas-vindas",
      "Embaixo do título do aviso de boas-vindas, logo depois de entrar.",
    ),
    invalidCredentials: plain(
      "login",
      "E-mail ou senha errados",
      "No formulário, quando o e-mail ou a senha não conferem.",
    ),
    emailNotConfirmed: plain(
      "login",
      "E-mail não confirmado",
      "No formulário, quando a pessoa tenta entrar antes de confirmar o e-mail.",
    ),
    loginRateLimited: plain(
      "login",
      "Muitas tentativas",
      "No formulário, depois de muitas tentativas de entrar seguidas.",
    ),
    loginRequired: plain(
      "login",
      "Precisa entrar",
      "Aviso no canto da tela quando a pessoa abre uma página que pede login sem estar logada.",
    ),
    forgotTitle: plain(
      "forgot",
      "Título",
      "No topo do cartão de pedir uma senha nova.",
    ),
    forgotIntro: plain(
      "forgot",
      "Introdução",
      "Embaixo do título, antes do campo de e-mail.",
    ),
    forgotSent: plain(
      "forgot",
      "Link enviado",
      "Aviso no canto da tela depois de pedir o link, já na página de entrar.",
    ),
    resetRateLimited: plain(
      "forgot",
      "Muitos pedidos",
      "No formulário, depois de muitos pedidos de link seguidos.",
    ),
    resetRequestFailed: plain(
      "forgot",
      "Pedido falhou",
      "No formulário, quando o pedido do link dá errado.",
    ),
    registerTitle: plain(
      "register",
      "Título",
      "No topo do cartão de cadastro.",
    ),
    registerIntro: plain(
      "register",
      "Introdução",
      "Embaixo do título, antes do formulário de cadastro.",
    ),
    signupBlocked: plain(
      "register",
      "Cadastro recusado",
      "No campo de e-mail, quando o cadastro não pode ser feito com esse e-mail.",
    ),
    signupRateLimited: plain(
      "register",
      "Muitos cadastros",
      "No formulário, depois de muitas tentativas de cadastro da mesma conexão.",
    ),
    signupDomainBlocked: plain(
      "register",
      "Provedor de e-mail recusado",
      "No campo de e-mail, quando o provedor do e-mail não é aceito.",
    ),
    confirmTitle: plain(
      "confirmEmail",
      "Título",
      "No topo do cartão, depois do cadastro.",
    ),
    confirmInstruction: plain(
      "confirmEmail",
      "Instrução",
      "Logo embaixo do título, depois do cadastro.",
    ),
    confirmSpam: plain(
      "confirmEmail",
      "Lembrete do spam",
      "Embaixo da instrução, em letra menor.",
    ),
    confirmRetry: rich(
      "confirmEmail",
      "Se o e-mail não chegar",
      "No pé da página, embaixo do botão de voltar.",
    ),
    registrationErrorTitle: plain(
      "registrationError",
      "Título",
      "No topo do cartão de erro.",
    ),
    registrationError: rich(
      "registrationError",
      "Explicação do erro",
      "Embaixo do título, antes do botão do WhatsApp.",
    ),
    emailConfirmed: plain(
      "link",
      "E-mail confirmado",
      "Aviso no canto da tela depois que a pessoa clica no link de confirmação.",
    ),
    passwordReset: plain(
      "link",
      "Senha redefinida",
      "Aviso no canto da tela depois que a pessoa clica no link de nova senha.",
    ),
    linkExpired: plain(
      "link",
      "Link expirado",
      "Aviso no canto da tela de entrar, quando o link já foi usado ou expirou.",
    ),
    invalidLink: plain(
      "link",
      "Link inválido",
      "Aviso no canto da tela de entrar, quando o link está incompleto.",
    ),
    missingResetCode: plain(
      "link",
      "Link de senha incompleto",
      "Aviso no canto da página inicial, quando o link de nova senha veio sem o código.",
    ),
    loggedOut: plain(
      "logout",
      "Saiu da conta",
      "Aviso no canto da página inicial logo depois de sair da conta.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof authSystemCopy>

export const accountSystemCopyPage = {
  documentId: "systemCopyAccount",
  title: "Conta",
  sections: {
    account: { title: "Gerenciar conta", path: ACCOUNT },
    changePassword: { title: "Mudar senha", path: CHANGE_PASSWORD },
    terms: { title: "Termos e condições", path: AGREE_TO_TERMS },
    basicData: { title: "Dados básicos", path: BASIC_DATA },
    ready: { title: "Conta pronta", path: ACCOUNT_READY },
  },
  fallback: accountSystemCopy,
  fields: {
    accountTitle: plain(
      "account",
      "Título",
      "No topo da página.",
    ),
    deleteAccountTitle: plain(
      "account",
      "Título de apagar conta",
      "No topo da janela que abre ao clicar em \"Apagar conta\".",
    ),
    deleteAccountBody: rich(
      "account",
      "Apagar conta",
      "Na janela que abre ao clicar em \"Apagar conta\".",
    ),
    changePasswordTitle: plain(
      "changePassword",
      "Título",
      "No topo da página.",
    ),
    changePasswordIntro: plain(
      "changePassword",
      "Introdução",
      "Embaixo do título, antes dos campos de senha.",
    ),
    passwordChanged: plain(
      "changePassword",
      "Senha mudada",
      "Aviso no canto da tela depois de mudar a senha, já em Gerenciar conta.",
    ),
    samePassword: plain(
      "changePassword",
      "Mesma senha",
      "No formulário, quando a senha nova é igual à atual.",
    ),
    passwordChangeFailed: plain(
      "changePassword",
      "Mudança falhou",
      "No formulário, quando não foi possível mudar a senha.",
    ),
    termsTitle: plain(
      "terms",
      "Título",
      "No topo da página.",
    ),
    termsAlertTitle: plain(
      "terms",
      "Título do alerta",
      "Em vermelho, no topo do quadro antes dos termos.",
    ),
    termsAlert: plain(
      "terms",
      "Alerta antes dos termos",
      "No quadro vermelho do topo, embaixo do título do alerta.",
    ),
    terms: long(
      "terms",
      "Termos",
      "O texto inteiro dos termos, com seus títulos, entre o alerta e a política de privacidade.",
    ),
    privacyPolicy: rich(
      "terms",
      "Política de privacidade",
      "Depois dos termos, antes da caixa de concordar.",
    ),
    termsSaved: plain(
      "terms",
      "Escolhas salvas",
      "Aviso no canto da tela depois de concordar, já em Dados básicos.",
    ),
    newsletterWarning: plain(
      "terms",
      "Listas de e-mail não atualizadas",
      "Aviso no canto da tela depois de concordar, quando as escolhas de e-mail não chegaram às listas.",
    ),
    basicDataTitle: plain(
      "basicData",
      "Título",
      "No topo da página.",
    ),
    basicDataInitial: plain(
      "basicData",
      "Introdução, primeira vez",
      "Embaixo do título, quando a pessoa preenche os dados pela primeira vez.",
    ),
    basicDataUpdate: plain(
      "basicData",
      "Introdução, atualização",
      "Embaixo do título, quando a pessoa volta para mudar os dados.",
    ),
    basicDataOrphan: plain(
      "basicData",
      "Introdução, perfil anterior",
      "Embaixo do título, quando encontramos um perfil antigo com o e-mail da pessoa.",
    ),
    documentsNotice: plain(
      "basicData",
      "Aviso dos documentos",
      "Antes dos campos de CPF e RG.",
    ),
    raceNotice: plain(
      "basicData",
      "Aviso de cor ou raça",
      "Depois do campo de cor ou raça.",
    ),
    cpfExemptionPending: plain(
      "basicData",
      "Pedido sem CPF aguardando",
      "No lugar do link \"Não tenho CPF\", depois que a pessoa pede para se cadastrar sem CPF.",
    ),
    cpfNotYetExempt: plain(
      "basicData",
      "Cadastro sem CPF ainda não liberado",
      "No campo de CPF, ao salvar sem CPF antes da administração liberar.",
    ),
    basicDataSaved: plain(
      "basicData",
      "Dados salvos",
      "Aviso no canto da tela depois de salvar os dados.",
    ),
    readyTitle: plain(
      "ready",
      "Título",
      "No topo do cartão.",
    ),
    accountReady: rich(
      "ready",
      "Explicação",
      "Embaixo do título, antes do botão de ver eventos.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof accountSystemCopy>

const title = (section: string, where: string) =>
  plain(section, "Título", where)

const withVariables = (
  field: SystemCopyField,
  ...variables: string[]
): SystemCopyField => ({ ...field, variables })

export const dashboardSystemCopyPage = {
  documentId: "systemCopyDashboard",
  title: "Painel e candidatura",
  sections: {
    dashboard: { title: "Painel", path: DASHBOARD },
    myParties: { title: "Minhas festas", path: MY_PARTIES },
    application: { title: "Candidatura", path: EVENT_DATA(ANY_EVENT) },
    confirmation: {
      title: "Candidatura enviada",
      path: EVENT_APPLICATION_SENT(ANY_EVENT),
    },
    invite: { title: "Convite", path: INVITE("[código]") },
  },
  fallback: dashboardSystemCopy,
  fields: {
    welcomeTitle: plain(
      "dashboard",
      "Boas-vindas",
      "Título do quadro do topo, que só aparece para quem nunca se candidatou.",
    ),
    welcomeBody: plain(
      "dashboard",
      "Texto das boas-vindas",
      "No quadro do topo, embaixo do título das boas-vindas.",
    ),
    appliedHeading: plain(
      "dashboard",
      "Título das candidaturas",
      "Acima da lista de eventos em que a pessoa se candidatou.",
    ),
    emptyApplied: plain(
      "dashboard",
      "Sem candidaturas",
      "No lugar da lista de candidaturas, quando a pessoa não tem nenhuma.",
    ),
    availableHeading: plain(
      "dashboard",
      "Título dos eventos",
      "Acima da lista de eventos abertos.",
    ),
    emptyAvailable: plain(
      "dashboard",
      "Sem eventos",
      "No lugar da lista de eventos, quando não há nenhum.",
    ),
    loadFailed: plain(
      "dashboard",
      "Eventos não carregaram",
      "No lugar das listas, quando os eventos não puderam ser lidos.",
    ),
    termsRequired: plain(
      "dashboard",
      "Precisa aceitar os termos",
      "Aviso no canto da tela quando a pessoa abre o painel sem ter aceitado os termos, já na página dos termos.",
    ),
    cancelTitle: plain(
      "dashboard",
      "Título de cancelar",
      "No topo da janela que abre ao clicar em \"Cancelar candidatura\".",
    ),
    cancelDescription: plain(
      "dashboard",
      "Pergunta de cancelar",
      "Na janela de cancelar, antes do campo do motivo.",
    ),
    paidCancelHint: plain(
      "dashboard",
      "Cancelar depois de pagar",
      "No cartão do evento, quando a pessoa já pagou e o cancelamento é pelo WhatsApp.",
    ),
    cancelFailed: plain(
      "dashboard",
      "Cancelamento falhou",
      "No cartão do evento, quando o cancelamento dá errado.",
    ),
    calendarFailed: plain(
      "dashboard",
      "Agenda falhou",
      "Aviso no canto da tela quando o arquivo de agenda do evento não pôde ser gerado.",
    ),
    myPartiesTitle: title("myParties", "No topo da página."),
    myPartiesIntro: plain(
      "myParties",
      "Introdução",
      "Embaixo do título, antes da lista de festas.",
    ),
    myPartiesEmpty: plain(
      "myParties",
      "Sem festas",
      "No lugar da lista, quando a pessoa ainda não foi a nenhuma festa.",
    ),
    applicationTitle: title("application", "No topo da página."),
    applicationIntro: rich(
      "application",
      "Introdução",
      "Embaixo do título, antes das perguntas.",
    ),
    quizExpired: plain(
      "application",
      "Teste vencido",
      "Embaixo do botão de enviar, quando faz tempo que a pessoa respondeu o teste das regras.",
    ),
    likertRequired: plain(
      "application",
      "Precisa da Escala de Likert",
      "Embaixo do botão de enviar, quando falta responder a Escala de Likert.",
    ),
    emailFailedTitle: plain(
      "application",
      "E-mail não enviado",
      "Título do aviso no canto da tela, depois de enviar, quando o e-mail da candidatura falhou.",
    ),
    emailFailedBody: plain(
      "application",
      "Texto do e-mail não enviado",
      "Embaixo do título do aviso de e-mail não enviado.",
    ),
    applicationFailed: plain(
      "application",
      "Candidatura falhou",
      "Embaixo do botão de enviar, quando a candidatura dá errado.",
    ),
    eventNotFound: plain(
      "application",
      "Evento não encontrado",
      "Embaixo do botão de enviar, quando o evento não existe mais.",
    ),
    notAccepting: plain(
      "application",
      "Evento sem candidaturas",
      "Embaixo do botão de enviar, quando o evento não está recebendo candidaturas.",
    ),
    registrationClosed: plain(
      "application",
      "Candidaturas encerradas",
      "Embaixo do botão de enviar, quando o evento lotou.",
    ),
    confirmationTitle: title("confirmation", "No topo do cartão."),
    confirmationReceived: plain(
      "confirmation",
      "Recebemos",
      "Logo embaixo do título.",
    ),
    confirmationWarning: rich(
      "confirmation",
      "Atenção",
      "Embaixo de \"Recebemos\": candidatura não garante vaga.",
    ),
    confirmationEmail: plain(
      "confirmation",
      "E-mail a caminho",
      "Antes do botão de voltar para o painel.",
    ),
    inviteInvalidTitle: plain(
      "invite",
      "Título de convite inválido",
      "No topo da página, quando o convite não existe mais.",
    ),
    inviteInvalid: rich(
      "invite",
      "Convite inválido",
      "Embaixo do título de convite inválido.",
    ),
    inviteWrongPersonTitle: plain(
      "invite",
      "Título de convite de outra pessoa",
      "No topo da página, quando o convite foi feito para outra conta.",
    ),
    inviteWrongPerson: rich(
      "invite",
      "Convite de outra pessoa",
      "Embaixo do título de convite de outra pessoa.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof dashboardSystemCopy>

export const rulesSystemCopyPage = {
  documentId: "rules",
  documentType: "rules",
  title: "Regras",
  sections: {
    eventRules: { title: "Candidatura: regras e teste", path: EVENT_RULES(ANY_EVENT) },
    rulesPage: { title: "Regras e Acordos", path: RULES },
  },
  fallback: rulesSystemCopy,
  fields: {
    rulesTitle: title("eventRules", "No topo da página, antes das regras."),
    rulesIntro: rich(
      "eventRules",
      "Introdução",
      "Embaixo do título, antes das regras.",
    ),
    generalRulesTitle: plain(
      "eventRules",
      "Título das Regras Gerais",
      "Acima das Regras Gerais nesta página.",
    ),
    agreementsTitle: plain(
      "eventRules",
      "Título dos Acordos",
      "Acima dos Acordos nesta página.",
    ),
    privateRulesTitle: plain(
      "eventRules",
      "Título das Regras Privadas",
      "Acima das Regras Privadas nesta página.",
    ),
    rulesUnavailable: plain(
      "eventRules",
      "Regras indisponíveis",
      "No lugar das regras, aqui e em Regras e Acordos, quando elas não puderam ser lidas.",
    ),
    quizTitle: plain(
      "eventRules",
      "Título do teste",
      "No topo do quadro do teste, depois das regras.",
    ),
    shuffleNotice: plain(
      "eventRules",
      "Aviso do embaralhamento",
      "Embaixo do título do teste.",
    ),
    veteranWager: plain(
      "eventRules",
      "Desafio de quem já foi",
      "Embaixo do aviso do embaralhamento, só para quem já foi a uma festa.",
    ),
    veteranLostWager: plain(
      "eventRules",
      "Desafio perdido",
      "No lugar do desafio, quando a pessoa errou uma das três primeiras perguntas.",
    ),
    closedTitle: plain(
      "eventRules",
      "Título de inscrições indisponíveis",
      "No lugar das regras e do teste, quando o evento foi cancelado ou já aconteceu.",
    ),
    eventCancelled: plain(
      "eventRules",
      "Evento cancelado",
      "Embaixo do título de inscrições indisponíveis, quando o evento foi cancelado.",
    ),
    eventCompleted: plain(
      "eventRules",
      "Evento já aconteceu",
      "Embaixo do título de inscrições indisponíveis, quando o evento já aconteceu.",
    ),
    rulesPageTitle: title("rulesPage", "No topo da página."),
    rulesHeading: plain(
      "rulesPage",
      "Título das regras",
      "Acima das Regras Gerais e Privadas.",
    ),
    agreementsHeading: plain(
      "rulesPage",
      "Título dos acordos",
      "Acima dos Acordos.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof rulesSystemCopy>

const ANY_CHARGE = "[cobrança]"

export const paymentSystemCopyPage = {
  documentId: "paymentMessages",
  documentType: "paymentMessages",
  title: "Mensagens de pagamento",
  sections: {
    payment: { title: "Pagamento", path: PAYMENT(ANY_CHARGE) },
    thanks: { title: "Depois de pagar", path: PAYMENT_THANKS(ANY_CHARGE) },
  },
  fallback: paymentSystemCopy,
  fields: {
    paymentTitle: withVariables(
      title("payment", "No topo do cartão de pagamento."),
      "evento",
    ),
    chooseOption: plain(
      "payment",
      "Escolha da forma",
      "Acima das formas de pagamento.",
    ),
    priceIntro: withVariables(
      plain(
        "payment",
        "Valor do evento",
        "Embaixo de \"Escolha da forma\", antes das opções. {{valor}} é o preço do evento.",
      ),
      "valor",
    ),
    installmentsNote: plain(
      "payment",
      "Nota das parcelas",
      "Embaixo das opções, quando alguma é parcelada.",
    ),
    dueAt: withVariables(
      plain(
        "payment",
        "Validade do link",
        "Antes do botão de pagar. {{data}} é quando o link vence.",
      ),
      "data",
    ),
    cpfTitle: plain(
      "payment",
      "Título do CPF",
      "No lugar das opções, quando a pessoa ainda não tem CPF cadastrado.",
    ),
    cpfBody: withVariables(
      plain(
        "payment",
        "Por que o CPF",
        "Embaixo do título do CPF. {{provedor}} é o sistema de pagamento.",
      ),
      "provedor",
    ),
    paidTitle: plain(
      "payment",
      "Título de já pago",
      "No lugar das opções, quando o pagamento já foi confirmado.",
    ),
    paidBody: withVariables(
      plain(
        "payment",
        "Recibo",
        "Embaixo do título de já pago. {{valor}} é o valor pago e {{data}} o dia.",
      ),
      "valor",
      "data",
    ),
    closedTitle: plain(
      "payment",
      "Título de link indisponível",
      "Aqui e depois de pagar, quando a cobrança foi cancelada ou expirou.",
    ),
    closedBody: plain(
      "payment",
      "Link indisponível",
      "Embaixo do título de link indisponível.",
    ),
    notYours: plain(
      "payment",
      "Link de outra pessoa",
      "Aviso no canto do painel quando a pessoa abre um link de pagamento que não é dela.",
    ),
    chargeClosed: plain(
      "payment",
      "Cobrança fechada",
      "Aviso no canto da tela ao pagar uma cobrança que não está mais aberta.",
    ),
    unknownOption: plain(
      "payment",
      "Forma não oferecida",
      "Aviso no canto da tela quando a forma escolhida não está entre as oferecidas.",
    ),
    customerTaken: plain(
      "payment",
      "CPF de outra pessoa",
      "Aviso no canto da tela quando o CPF da conta já pertence a outra pessoa no sistema de pagamento.",
    ),
    thanksTitle: title(
      "thanks",
      "No topo, logo depois de escolher e pagar, enquanto o pagamento não confirma.",
    ),
    thanksBody: plain(
      "thanks",
      "Texto",
      "Embaixo do título, enquanto o pagamento não confirma.",
    ),
    thanksPaidTitle: plain(
      "thanks",
      "Título de confirmado",
      "No topo, quando o pagamento já confirmou.",
    ),
    thanksPaidBody: plain(
      "thanks",
      "Texto de confirmado",
      "Embaixo do título de confirmado.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof paymentSystemCopy>

export const sharedSystemCopyPage = {
  documentId: "systemCopyShared",
  title: "Textos compartilhados",
  sections: {
    notices: { title: "Avisos das páginas com login", path: DASHBOARD },
    emails: { title: "Seus e-mails", path: EMAILS },
    feedback: { title: "Feedback", path: FEEDBACK },
    ageGate: { title: "Aviso +18", path: HOME },
  },
  fallback: sharedSystemCopy,
  fields: {
    profileUpdateTitle: plain(
      "notices",
      "Título de atualizar o perfil",
      "Na janela que cobre qualquer página com login quando faltam dados no perfil (cor ou raça, CPF ou celular).",
    ),
    profileUpdate: rich(
      "notices",
      "Atualizar o perfil",
      "Embaixo do título de atualizar o perfil. Diga quais dados faltam e por quê.",
    ),
    emailsCheckTitle: plain(
      "notices",
      "Título de conferir os e-mails",
      "Na janela que cobre qualquer página com login até a pessoa confirmar suas escolhas de e-mail.",
    ),
    emailsCheck: plain(
      "notices",
      "Conferir os e-mails",
      "Embaixo do título de conferir os e-mails.",
    ),
    emailsTitle: title("emails", "No topo da página."),
    emailsIntro: withVariables(
      rich(
        "emails",
        "Introdução",
        "Embaixo do título. {{email}} é o endereço da pessoa.",
      ),
      "email",
    ),
    emailsAlwaysSent: plain(
      "emails",
      "E-mails que sempre enviamos",
      "Antes das escolhas, aqui e nos Termos e condições.",
    ),
    alertsOffWarning: plain(
      "emails",
      "Aviso de desligar as inscrições",
      "Embaixo da escolha de avisos de inscrição, quando a pessoa a desmarca, aqui e nos Termos e condições.",
    ),
    emailsSaved: plain(
      "emails",
      "Escolhas salvas",
      "Aviso no canto da tela depois de salvar as escolhas.",
    ),
    emailsBounced: plain(
      "emails",
      "E-mail não entregue",
      "No topo, quando os e-mails para o endereço da pessoa estão voltando.",
    ),
    feedbackTitle: title("feedback", "No topo da página."),
    feedbackIntro: plain(
      "feedback",
      "Introdução",
      "Embaixo do título.",
    ),
    feedbackScope: plain(
      "feedback",
      "Escopo",
      "Embaixo da introdução: o que a Positiv apura.",
    ),
    feedbackParties: plain(
      "feedback",
      "Feedback de festas",
      "Embaixo do escopo, antes do formulário.",
    ),
    feedbackRateLimited: plain(
      "feedback",
      "Feedback repetido",
      "Embaixo do botão de enviar, quando a pessoa já mandou um feedback há pouco.",
    ),
    feedbackSent: plain(
      "feedback",
      "Feedback enviado",
      "Aviso no canto da tela depois de enviar.",
    ),
    ageGateTitle: plain(
      "ageGate",
      "Título do aviso +18",
      "Na janela que cobre a primeira página pública que a pessoa abre na sessão, para quem não está logade.",
    ),
    ageGateQuestion: rich(
      "ageGate",
      "Pergunta do aviso +18",
      "Embaixo do título, antes dos botões Sim e Não. Quem responde Não sai do site.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof sharedSystemCopy>

const surveyScreen = SURVEY(ANY_EVENT)
const surveyAnswersScreen = SURVEY_ANSWERS(ANY_EVENT)

// The texts sit in the survey document, after the questions, so the whole
// survey is edited in one place.
export const surveySystemCopyPage = {
  documentId: "postEventSurvey",
  documentType: "postEventSurvey",
  title: "Pesquisa pós-festa",
  sections: {
    answer: { title: "Tela das perguntas", path: surveyScreen },
    refusals: { title: "Avisos", path: surveyScreen },
    done: { title: "Pesquisa respondida", path: surveyScreen },
    answers: { title: "Suas respostas", path: surveyAnswersScreen },
  },
  fallback: surveySystemCopy,
  fields: {
    groupNotice: plain(
      "answer",
      "Aviso do grupo",
      "No topo da pesquisa, embaixo do nome da festa, em todas as telas.",
    ),
    unavailable: plain(
      "answer",
      "Pesquisa indisponível",
      "No lugar das perguntas, quando a pesquisa não está publicada ou não pôde ser lida. Também aparece como erro ao enviar.",
    ),
    surveyChanged: plain(
      "answer",
      "Respostas recusadas",
      "Erro ao enviar, quando as perguntas mudaram enquanto a pessoa respondia ou alguma resposta não foi aceita.",
    ),
    notFound: plain(
      "refusals",
      "Festa não encontrada",
      "No lugar das perguntas, quando o link não é de nenhuma festa.",
    ),
    notOpen: plain(
      "refusals",
      "Pesquisa ainda não aberta",
      "No lugar das perguntas, antes do fim da festa ou com a pesquisa desligada nas configurações.",
    ),
    closed: plain(
      "refusals",
      "Pesquisa encerrada",
      "No lugar das perguntas, depois dos 5 dias que a pesquisa fica aberta.",
    ),
    notAttended: plain(
      "refusals",
      "Não compareceu",
      "No lugar das perguntas, para quem não esteve na festa.",
    ),
    answered: plain(
      "done",
      "Pesquisa já respondida",
      "No lugar das perguntas, quando a pessoa volta ao link depois de enviar.",
    ),
    sent: plain(
      "done",
      "Respostas enviadas",
      "No lugar das perguntas, logo depois de enviar.",
    ),
    answersTitle: title(
      "answers",
      "No topo da página com as respostas que a pessoa enviou.",
    ),
    answersIntro: plain(
      "answers",
      "Introdução",
      "Embaixo do título, do nome da festa e da data de envio.",
    ),
    answersEmpty: plain(
      "answers",
      "Sem respostas",
      "No lugar das respostas, quando a pessoa enviou a pesquisa sem responder nenhuma pergunta.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof surveySystemCopy>

export const SYSTEM_COPY_PAGES: readonly SystemCopyPage[] = [
  likertSystemCopyPage,
  authSystemCopyPage,
  accountSystemCopyPage,
  dashboardSystemCopyPage,
  rulesSystemCopyPage,
  paymentSystemCopyPage,
  sharedSystemCopyPage,
  surveySystemCopyPage,
]
