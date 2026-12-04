// Relative imports, not the ~ alias: the Studio package imports this module to
// generate its system copy fields, and its build cannot resolve ~.
import { authSystemCopy } from "../../copy/system/auth"
import { likertSystemCopy } from "../../copy/system/likert"
import paths from "../../lib/paths"

const {
  root: { HOME },
  auth: {
    LOGIN,
    FORGOT_PASSWORD,
    LOGON,
    LOGON_EMAIL_MESSAGE,
    REGISTRATION_ERROR,
    LOGON_CALLBACK,
  },
  dash: {
    account: { LIKERT, LIKERT_ANSWER },
  },
} = paths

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

export const likertSystemCopyPage = {
  documentId: "likertScale",
  documentType: "likertScale",
  title: "Escala de Likert",
  sections: {
    answer: { title: "Afirmações", path: LIKERT_ANSWER },
    history: { title: "Histórico", path: LIKERT },
  },
  fallback: likertSystemCopy,
  fields: {
    answerIntro: plain(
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

export const SYSTEM_COPY_PAGES: readonly SystemCopyPage[] = [
  likertSystemCopyPage,
  authSystemCopyPage,
]
