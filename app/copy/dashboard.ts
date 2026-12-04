import type { z } from "zod"
import type { agreeToTermsSchema } from "~/business/profile/profile-schemas"

export const dashboardCopy = {
  termsRequired: "Você precisa aceitar os termos antes de continuar",
  cancelFailed: "Ops, seu cancelamento deu errado. Comunique o administrador.",
  loadFailed: "Não foi possível carregar os eventos.",
  welcome: {
    title: "Sua conta está pronta",
    body: "Mas ter conta não te coloca em nenhuma festa. Escolha um evento abaixo e envie sua candidatura.",
  },
  directApply: {
    notAllowed: "Você não tem permissão para se candidatar diretamente",
    eventNotFound: "Evento não encontrado.",
    failed: "Sua candidatura teve um erro, tente novamente.",
  },
  emptyApplied: "Você não tem nenhuma candidatura no momento.",
  rulesLink: "Ler regras e acordos",
  emptyAvailable: "Nenhum evento por aqui no momento.",
  calendarFailed:
    "Erro ao gerar evento no calendário, tente novamente mais tarde",
} as const

export const agreeToTermsValidation = {
  agree: "Você só pode continuar se estiver de acordo.",
} as const

export const agreeToTermsCopy = {
  title: "Bem vinde à Positiv!",
  alert: {
    title: "Tem que ler tudo!",
  },
  labels: {
    agree: "Li tudo e estou de acordo!",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof agreeToTermsSchema>, string>
  >,
  buttonLabel: "Continuar",
  pendingButtonLabel: "Salvando...",
  validation: agreeToTermsValidation,
} as const

export const rulesPageCopy = {
  title: "Regras e Acordos",
  rulesHeading: "Regras",
  agreementsHeading: "Acordos",
} as const
