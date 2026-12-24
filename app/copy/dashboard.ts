import type { z } from "zod"
import type { agreeToTermsSchema } from "~/business/profile/profile-schemas"

export const dashboardCopy = {
  directApply: {
    notAllowed: "Você não tem permissão para se candidatar diretamente",
    eventNotFound: "Evento não encontrado.",
    failed: "Sua candidatura teve um erro, tente novamente.",
  },
  rulesLink: "Ler regras e acordos",
  openSurveys: {
    label: "Pesquisas abertas",
    answer: "Responder pesquisa",
    lead: "Leva poucos minutos e muda a próxima festa.",
    icon: "📝",
    eyebrowWithDeadline: (days: number) =>
      `Pesquisa pós-festa · ${
        days === 0
          ? "Último dia para responder"
          : days === 1
            ? "Fecha em 1 dia"
            : `Fecha em ${days} dias`
      }`,
  },
  you: {
    label: "Você na Positiv",
    attended: "Festas em que foi",
    since: "Na Positiv desde",
    surveysAnswered: "Pesquisas respondidas",
    more: "Ver mais",
  },
  myParties: {
    back: "Voltar para os eventos",
    columns: {
      party: "Festa",
      survey: "Pesquisa",
    },
    staff: "Staff",
    survey: {
      open: "Responder pesquisa",
      answered: "Ver minhas respostas",
    },
  },
} as const

export const agreeToTermsValidation = {
  agree: "Você só pode continuar se estiver de acordo.",
} as const

export const agreeToTermsCopy = {
  labels: {
    agree: "Li tudo e estou de acordo!",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof agreeToTermsSchema>, string>
  >,
  buttonLabel: "Continuar",
  pendingButtonLabel: "Salvando...",
  validation: agreeToTermsValidation,
} as const
