import type { z } from "zod"
import type { applyToEventSchema } from "~/business/application/application-schemas"

export const rulesDialogCopy = {
  title: "Confirmar candidatura",
  notesPrompt:
    "Se você tiver alguma nota ou comentário que gostaria que as pessoas administradoras soubessem, escreva-as abaixo:",
  notesPlaceholder: "O que quer que a gente saiba?",
  confirmation:
    "Você acertou tudo! Agora só falta clicar nesse botãozinho abaixo e confirmar sua candidatura.",
  emailNotice:
    "Você vai receber um email com os dados do evento, salve na sua agenda!",
  confirmLabel: "🎉 Confirmar!",
  cancelLabel: "😢 Cancelar",
} as const

export const rulesQuizCopy = {
  skipQuizDev: "Pular quiz (dev)",
  answerErrors: {
    wrongAnswer: "Você escolheu a resposta errada",
    noneCorrect: "Nenhuma das respostas selecionadas está correta",
    missingCorrect: "Você não selecionou todas as respostas corretas",
    hasIncorrect: "Você selecionou uma ou mais respostas incorretas",
  },
} as const

export const eventCardCopy = {
  adminView: "Ver evento",
  scheduled: "Candidaturas em breve",
  closed: "Candidaturas encerradas",
  apply: "Me candidatar",
  directApply: "Candidatura direta",
  comingSoon: "Candidate-se em breve",
  cancel: {
    trigger: "Cancelar candidatura",
    reasonLabel: "Quer contar por que está cancelando? (opcional)",
    reasonPlaceholder: "Seu motivo nos ajuda a melhorar os próximos eventos",
    confirmLabel: "😢 Cancelar",
    cancelLabel: "🎉 Voltar",
  },
  paidCancel: {
    trigger: "Cancelar pelo WhatsApp",
    whatsappMessage: (eventTitle?: string | null) =>
      eventTitle
        ? `Oi! Paguei minha inscrição no evento "${eventTitle}" e preciso cancelar.`
        : "Oi! Paguei minha inscrição em um evento e preciso cancelar.",
  },
  calendar: {
    trigger: "Adicionar ao calendário",
    title: "Adicionar ao calendário",
    checkHours:
      "Por favor checar se o horário do evento é o mesmo horário do site, as vezes o google viaja e coloca uns horários malucos",
    google: "Google Calendar",
    ical: "Baixar arquivo iCal",
  },
  payment: {
    pending: "Pagamento pendente",
    paid: "Pago",
    pay: "Pagar",
  },
} as const

export const eventApplicationCopy = {
  labels: {
    notes:
      "Você tem alguma nota ou comentário que gostaria que as pessoas administradoras soubessem?",
    referrals: "Há alguma pessoa que você queira indicar? Por quê?",
    referred: "Você foi indicade por alguém? Diga nomes!",
    companions:
      "Você pretende ir acompanhade? Se sim, nos diga o nome completo da(s) pessoa(s).",
    bond: "Se a pessoa que você quer ir junte não for, você ainda assim quer ir no evento?",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof applyToEventSchema>, string>
  >,
  descriptions: {
    notes: "Você tem algum aviso, lembrete, ideia, ou sugestão?",
    referrals:
      "Diga os nomes completos daquelas pessoas que você acha que têm tudo a ver com a gente e que querem muito participar — não esqueça de escrever a razão.",
    referred:
      'Se ninguém te indicou, escreva "ninguém". Diga os nomes completos de quem te indicou a Positiv — precisamos saber se foi uma indicação formal ("tem tudo a ver com você") ou informal ("ouvi numa mesa de bar").',
    companions: "Diga pra gente se você vai de galera — e quem é esse pessoal.",
    bond: "Se, pra você, tudo bem se você for selecionade e elas não, selecione a caixinha acima.",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof applyToEventSchema>, string>
  >,
  submitLabel: "🎉 Enviar candidatura!",
} as const

export const eventStatusBadgeCopy = {
  open: "Candidaturas abertas",
  scheduled: "Em breve",
  closed: "Candidaturas encerradas",
} as const

export const applicationConfirmationCopy = {
  backToDashboard: "Voltar para o painel",
} as const

export const inviteCopy = {
  backToDashboard: "Voltar para o painel",
} as const
