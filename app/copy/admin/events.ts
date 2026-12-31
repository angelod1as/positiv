import type { z } from "zod"
import type { eventFormSchema } from "~/business/event/event-schemas"
import { formatCurrency } from "~/lib/helpers/format-currency"

export const eventFormValidation = {
  emojiInvalid: "Precisa ser um emoji",
  ticketPriceTooSmall: "O valor deve ser de pelo menos R$ 1,00",
} as const

export const adminEventsCopy = {
  eventNotFound: "Evento não encontrado",
  saveFailed:
    "Ocorreu um erro adicionando seu evento, tente novamente. Erro: upsert",
  toasts: {
    errorTitle: "**Erro:**",
    updateParticipantFailed: "Ops, algo deu errado",
    updateParticipantSuccess: "Dados atualizados com sucesso",
    remindersQueued: "E-mails colocados na fila de envio com sucesso",
    statusUpdated: "Status atualizado com sucesso",
    statusUpdateFailed: "Não foi possível atualizar o status",
    demographicsUpdated: "Demografia atualizada com sucesso",
    demographicsUpdateFailed: "Não foi possível atualizar a demografia",
    listmonkSyncFailed: "Erro ao atualizar lista da newsletter",
    listmonkSyncSuccess: "Lista da newsletter atualizada com sucesso",
    noIntent:
      "A função foi executada mas não há um intent configurado para mostrar uma mensagem compatível",
  },
  createEdit: {
    createTitle: "Criar novo evento",
    editTitle: "Editar evento",
    saved: (isUpdate: boolean) =>
      isUpdate ? "Evento atualizado com sucesso" : "Evento criado com sucesso",
  },
  viewEvent: {
    loadParticipantsFailed: "Falha ao carregar participantes",
    numbers: {
      label: "Números do evento",
      applications: "Candidaturas",
      acceptedInProcess: "Aceites no processo",
      didNotRespond: "Não responderam",
      applicationsShare: (percent: number) => `${percent}% das candidaturas`,
      paid: "Pagos",
      acceptedShare: (percent: number) => `${percent}% dos aceites`,
      capacity: "Lotação",
      capacityShare: (percent: number) => `${percent}% da lotação preenchida`,
      noCapacity: "—",
    },
    tabs: {
      label: "Seções do evento",
      applications: (count: number) => `Candidaturas (${count})`,
      addAndInvite: "Adicionar e convidar",
      audience: "Perfil do público",
      details: "Dados e datas",
    },
    addAndInviteUnavailable:
      "Não é possível adicionar nem convidar pessoas neste evento agora.",
    audienceAfterCompleted:
      "O perfil do público aparece quando o evento for concluído.",
  },
  viewParticipant: {
    participantNotFound: "Participante não encontrade",
    profileNotFound: "Participante não encontrade.",
    notAppliedToEvent: "Participante não candidate neste evento.",
  },
  buttons: {
    download: "Baixar dados",
    moreActions: "Mais ações",
    copyRulesLink: "Copiar link de regras",
    rulesLinkCopied: "Link de regras copiado",
    rulesLinkCopyFailed: "Não foi possível copiar o link de regras",
  },
  downloadData: {
    staff: "Staff",
    foreignDocument: (document: string | null, issuer: string | null) =>
      issuer ? `${document ?? ""} (${issuer})` : (document ?? ""),
  },
  generalData: {
    title: "Dados gerais",
    field: (label: string | undefined, value: string | number) =>
      `${label ?? ""}: ${value}`,
    ticketPrice: (label: string | undefined, cents: number) =>
      `${label ?? ""}: ${formatCurrency(cents)}`,
  },
  datesAndTimes: {
    title: "Datas e horários",
    start: "Início",
    end: "Fim",
    applications: "Candidaturas",
    payment: "Pagamento",
    group: "Grupo",
    event: "Evento",
  },
  form: {
    labels: {
      title: "Nome da festa",
      emoji: "Emoji",
      location: "Local",
      ticket_price: "Valor",
      total_spots: "Lotação",
      auto_publish: "Publicar automaticamente",
      time_event_start: "Início do evento",
      time_event_end: "Fim do evento",
      time_application_start: "Abertura das candidaturas",
      time_group_start: "Início do grupo",
      time_group_end: "Encerramento do grupo",
      time_payment_start: "Início dos pagamentos",
      time_payment_end: "Encerramento dos pagamentos",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof eventFormSchema>, string>
    >,
    descriptions: {
      auto_publish:
        "Quando marcado, o evento será publicado automaticamente na data de abertura das candidaturas",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof eventFormSchema>, string>
    >,
    placeholders: {
      title: "Rapa do Tacho",
      location: "Motel Harmony",
      ticket_price: "200",
      total_spots: "60",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof eventFormSchema>, string>
    >,
    sections: {
      generalData: "Dados gerais",
      dates: "Datas",
      applications: "Candidaturas",
      group: "Grupo",
      payments: "Pagamentos",
    },
    ticketPricePrefix: "R$",
    totalSpotsSuffix: "pessoas",
    emojiInvalid: eventFormValidation.emojiInvalid,
    startDateRequired: "Você deve preencher a data de início",
    calculateDates: "Calcular datas automaticamente",
    submit: "Salvar",
  },
  statusForm: {
    label: "Status do evento",
    scheduledTitle: "📅 Publicação Automática Agendada",
    scheduledFor: (date: string | undefined) =>
      `Este evento será publicado automaticamente em ${date ?? ""}`,
    awaitingTitle: "⏳ Aguardando Publicação Automática",
    awaiting:
      "Este evento está pronto para ser publicado automaticamente (será atualizado em até 5 minutos)",
    manualTitle: "✋ Publicação Manual",
    manual: `Este evento requer publicação manual. Altere o status para "Candidaturas abertas" quando desejar publicar.`,
  },
  demographics: {
    title: "Demographics",
    updating: "Atualizando...",
    update: "Atualizar Demografia",
    empty:
      "Não há dados demográficos. Clique em 'Atualizar Demografia' para calcular.",
    othersSeparator: " - ",
    suffixes: {
      participants: " participantes",
      years: " anos",
    },
    general: {
      title: "Geral",
      total: "Total",
      veterans: "Veteranes",
      rookies: "Novates",
    },
    gender: {
      title: "Gênero",
      cis: "Cis",
      trans: "Trans",
      others: "Outros",
    },
    orientation: {
      title: "Orientação",
      straight: "Héteres",
      biPan: "Bi/Pan",
      homo: "Homo",
      aceDemi: "Ace/Demi",
      others: "Outros",
    },
    raceColor: {
      title: "Raça ou cor",
      yellow: "Amarela",
      white: "Branca",
      indigenous: "Indígena",
      brown: "Parda",
      black: "Preta",
      others: "Outros",
    },
    age: {
      title: "Idades",
      min: "Menor",
      average: "Média",
      max: "Maior",
    },
  },
  rejectedParticipants: {
    noName: "(sem nome)",
    summary: (count: number) =>
      count === 1
        ? "1 participante rejeitade se candidatou a este evento"
        : `${count} participantes rejeitades se candidataram a este evento`,
  },
  listmonk: {
    createList: "Criar lista da newsletter",
    updateList: "Atualizar lista da newsletter",
    creating: "Criando...",
    updating: "Atualizando...",
    filtersDescription:
      "Selecione os filtros para sincronizar participantes com a newsletter.",
    approvalStatus: "Status de Aprovação",
    applicationStatus: "Status de Processo",
    attendanceStatus: "Status de Presença",
    approvalStatusOption: (name: string | undefined) =>
      `Status de Aprovação: ${name ?? ""}`,
    applicationStatusOption: (name: string | undefined) =>
      `Status de Processo: ${name ?? ""}`,
    attendanceStatusOption: (name: string | undefined) =>
      `Status de Presença: ${name ?? ""}`,
    syncing: "Sincronizando...",
    sync: "Sincronizar",
  },
} as const
